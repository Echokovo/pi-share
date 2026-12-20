// 让指定工具调用（以及读图片的调用）从 pi-collapse-transcript 的活动折叠组里独立出来。
// 规则写在同目录的 standalone-tools.json：
//   tools      工具名列表，命中的调用永远单独成段
//   imageTools 结果里带图片时才单独成段的工具（默认 ["read"]）
//   expand     单独成段的行是否展开显示内容（默认 true）
//
// 只按工具名匹配图片规则，不要用「结果里含图片」这种通配条件：pi 的
// ToolExecutionComponent.imageComponents 对任何结果含 image 块的工具都会填，
// codemode 这类复合工具把子调用（read 图片）的 image 块带在自己的结果里，
// 于是连同它的嵌套工具行一起被摘出来，整段摊平（2026-12-07 修）。
//
// 原理：libtui 的 transcript bridge 用形状守卫判断 chat 子节点是不是 tool
// （pi-libtui/src/host/transcript-bridge.ts 的 tool()，要求 executionStarted 是 boolean）。
// 把命中节点的 executionStarted 置为 undefined，它就被归类成 content，
// ActivityTranscript.render() 遇到 content 会 flush，于是该行自立门户并把前后两组断开。
//
// 改动配置后 /reload 生效；卸载直接删本文件与 json。
import { readFileSync } from "node:fs";
import { ensureFoldingRegistry } from "../npm/node_modules/@luan.sh/pi-collapse-transcript/node_modules/@luan.sh/pi-libtui/src/folding.ts";

const CONFIG_PATH = new URL("./standalone-tools.json", import.meta.url);
const STATE = Symbol.for("pi-libtui/folding/registry-state/v2");
const WIDGET_KEY = "pi-standalone-tools";

interface Config {
	tools: string[];
	imageTools: string[];
	expand: boolean;
}

interface FoldLike {
	isFolded(): boolean;
}

interface NativeToolLike {
	toolCallId?: string;
	toolName?: string;
	executionStarted?: boolean;
	imageComponents?: unknown[];
	expanded?: boolean;
	setExpanded?(expanded: boolean): void;
	stackChildren?: unknown[];
	children?: unknown[];
}

/** 每次轮询都重新读配置，改完 json 换个回合就能生效。 */
function loadConfig(): Config {
	const fallback: Config = { tools: [], imageTools: ["read"], expand: true };
	try {
		const raw = JSON.parse(readFileSync(CONFIG_PATH, "utf8")) as Partial<Config> & { imageResults?: unknown };
		return {
			tools: Array.isArray(raw.tools) ? raw.tools.filter((name): name is string => typeof name === "string") : [],
			// 旧配置的布尔开关等价于「只对 read 生效 / 完全关闭」。
			imageTools: Array.isArray(raw.imageTools)
				? raw.imageTools.filter((name): name is string => typeof name === "string")
				: typeof raw.imageResults === "boolean"
					? raw.imageResults
						? ["read"]
						: []
					: fallback.imageTools,
			expand: typeof raw.expand === "boolean" ? raw.expand : fallback.expand,
		};
	} catch {
		return fallback;
	}
}

function foldTargets(): FoldLike[] {
	const registry = ensureFoldingRegistry() as unknown as Record<PropertyKey, unknown>;
	const state = registry[STATE] as { targets?: FoldLike[] } | undefined;
	return state?.targets ?? [];
}

function wants(config: Config, tool: NativeToolLike): boolean {
	if (typeof tool.toolName !== "string") return false;
	if (config.tools.includes(tool.toolName)) return true;
	if (!config.imageTools.includes(tool.toolName)) return false;
	return Array.isArray(tool.imageComponents) && tool.imageComponents.length > 0;
}

/** 只看工具组件本身（不递归进它的兄弟），命中就摘出来。 */
function detach(node: unknown, config: Config, depth = 0): boolean {
	if (!node || typeof node !== "object" || depth > 6) return false;
	const value = node as NativeToolLike;
	let changed = false;
	const isTool =
		typeof value.toolCallId === "string" &&
		typeof value.toolName === "string" &&
		typeof value.executionStarted === "boolean";
	if (isTool && wants(config, value)) {
		// 破坏守卫里的布尔字段：该节点不再是 tool entry。
		value.executionStarted = undefined;
		// Pi 自己的工具输出折叠也要打开，否则内容仍藏在这一行的 disclose 里。
		if (config.expand && value.expanded === false) value.setExpanded?.(true);
		changed = true;
	}
	for (const kids of [value.stackChildren, value.children]) {
		if (!Array.isArray(kids)) continue;
		for (const kid of kids) if (detach(kid, config, depth + 1)) changed = true;
	}
	// 不进入 resultRendererComponent：嵌套子调用属于父工具自己的渲染，摘出来只会破坏父行。
	return changed;
}

/** 扫一遍所有折叠组的内容，把命中规则的调用摘出来。 */
function detachAll(config: Config): boolean {
	let changed = false;
	for (const target of foldTargets()) {
		const modes = (target as unknown as Record<string, unknown>).modes;
		if (!Array.isArray(modes)) continue;
		for (const mode of modes) {
			const component = (mode as Record<string, unknown>)?.component;
			if (detach(component, config)) changed = true;
		}
	}
	return changed;
}

export default function (pi: any): void {
	let tui: { requestRender?: () => void } | undefined;
	const timers = new Set<ReturnType<typeof setInterval>>();

	const poll = (intervalMs: number, attempts: number): void => {
		let remaining = attempts;
		const timer = setInterval(() => {
			remaining -= 1;
			if (detachAll(loadConfig())) tui?.requestRender?.();
			if (remaining <= 0) {
				clearInterval(timer);
				timers.delete(timer);
			}
		}, intervalMs);
		timers.add(timer);
	};

	pi.on("session_start", (_event: any, ctx: any) => {
		// 借一个零高度 widget 拿到 TUI 引用，用来在摘除后触发重绘。
		ctx?.ui?.setWidget?.(WIDGET_KEY, (value: any) => {
			tui = value;
			return { render: () => [], invalidate() {} };
		});
		// 历史转录是重建出来的，需要主动扫一遍（组件挂上需要时间，所以轮询）。
		poll(150, 20);
	});

	pi.on("tool_execution_end", (event: any) => {
		const name = event?.toolName;
		if (typeof name !== "string") return;
		const config = loadConfig();
		if (!config.tools.includes(name) && !config.imageTools.includes(name)) return;
		poll(80, 12);
	});

	pi.on("session_shutdown", () => {
		for (const timer of timers) clearInterval(timer);
		timers.clear();
	});
}
