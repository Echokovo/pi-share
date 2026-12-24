// 让指定工具调用（以及读图片的调用）从 pi-collapse-transcript 的活动折叠组里独立出来。
// 规则写在同目录的 standalone-tools.json：
//   tools      工具名列表，命中的调用永远单独成段
//   imageTools 结果里带图片时才单独成段的工具（默认 ["read", "codemode"]）
//   expand     单独成段的行是否展开显示内容（默认 false，跟随 Pi 自身状态）
//   noExpand   即使 expand 为 true 也不强制展开的工具名（图片仍由 Pi 独立渲染）
//
// 只按顶层工具组件匹配图片规则，不递归进工具参数或结果渲染里的嵌套调用：
// codemode 这类复合工具会把子调用（如并行 read 图片）的结果图片挂在自己的
// imageComponents 上，所以也要把 codemode 列入 imageTools；但嵌套子调用属于
// 父工具自己的渲染，不能单独摘出来（2026-12-07 修的摊平问题）。
//
// 原理：libtui 的 transcript bridge 用形状守卫判断 chat 子节点是不是 tool
// （pi-libtui/src/host/transcript-bridge.ts 的 tool()，要求 executionStarted 是 boolean）。
// 把命中节点的 executionStarted 置为 undefined，它就被归类成 content，
// ActivityTranscript.render() 遇到 content 会 flush，于是该行自立门户并把前后两组断开。
//
// 另外 pi-libtui 的 native-tool-bridge 会把 codemode 的 renderer 换成
// CodeModePresentation。这里给 InteractiveMode.prototype.getRegisteredToolDefinition
// 再包一层，仅对 codemode 用一个 ui=undefined 的影子 this 调用下层方法，让 bridge
// 查不到 host（hosts.get(this.ui)），从而拿回 Pi 原生 codemode renderer。
//
// 改动配置后 /reload 生效；卸载直接删本文件与 json。
import { readFileSync } from "node:fs";
import { InteractiveMode } from "@earendil-works/pi-coding-agent";
import { ensureFoldingRegistry } from "../npm/node_modules/@luan.sh/pi-collapse-transcript/node_modules/@luan.sh/pi-libtui/src/folding.ts";

const CONFIG_PATH = new URL("./standalone-tools.json", import.meta.url);
const STATE = Symbol.for("pi-libtui/folding/registry-state/v2");
const WIDGET_KEY = "pi-standalone-tools";
const RENDERER_BYPASS = Symbol.for("pi-standalone-tools/native-renderer-bypass/v1");

interface RendererBypassState {
	original: (this: unknown, toolName: string) => unknown;
	bypass: (this: unknown, toolName: string) => unknown;
}

interface Config {
	tools: string[];
	imageTools: string[];
	expand: boolean;
	noExpand: string[];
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
	const fallback: Config = { tools: [], imageTools: ["read", "codemode"], expand: false, noExpand: [] };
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
			noExpand: Array.isArray(raw.noExpand)
				? raw.noExpand.filter((name): name is string => typeof name === "string")
				: fallback.noExpand,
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

/** 只看顶层工具组件（不递归进工具自己的 children / 结果渲染），命中就摘出来。 */
function detach(node: unknown, config: Config, depth = 0): boolean {
	if (!node || typeof node !== "object" || depth > 6) return false;
	const value = node as NativeToolLike;
	const isTool = typeof value.toolCallId === "string" && typeof value.toolName === "string";
	if (isTool) {
		// 已摘除（executionStarted 已不是 boolean）或未命中规则的顶层工具都不再向下扫描，
		// 避免进到复合工具的嵌套子调用里，把它们单独摘出来破坏父行。
		if (typeof value.executionStarted !== "boolean" || !wants(config, value)) return false;
		// 破坏守卫里的布尔字段：该节点不再是 tool entry。
		value.executionStarted = undefined;
		// Pi 自己的工具输出折叠也要打开，否则内容仍藏在这一行的 disclose 里。
		if (config.expand && !config.noExpand.includes(value.toolName!) && value.expanded === false)
			value.setExpanded?.(true);
		return true;
	}
	let changed = false;
	for (const kids of [value.stackChildren, value.children]) {
		if (!Array.isArray(kids)) continue;
		for (const kid of kids) if (detach(kid, config, depth + 1)) changed = true;
	}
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

/** 让 codemode 绕过 pi-libtui 的 native-tool-bridge，继续用 Pi 原生 renderer。 */
function installNativeRendererBypass(): void {
	const proto = (InteractiveMode as unknown as { prototype?: Record<PropertyKey, unknown> })?.prototype;
	if (!proto || typeof proto.getRegisteredToolDefinition !== "function") return;
	const existing = proto[RENDERER_BYPASS] as RendererBypassState | undefined;
	if (existing && proto.getRegisteredToolDefinition === existing.bypass) return;
	const original = proto.getRegisteredToolDefinition as RendererBypassState["original"];
	const bypass = function (this: unknown, toolName: string): unknown {
		if (toolName !== "codemode") return original.call(this, toolName);
		// libtui 的 wrappedGet 只在 hosts WeakMap 里按 this.ui 查 host；
		// 影子对象隐藏 ui 即可让它返回未经 nativeOrchestrationRenderers 包装的定义，
		// 不改动真实的 InteractiveMode 实例。
		const shadow = Object.create(this as object) as Record<PropertyKey, unknown>;
		Object.defineProperty(shadow, "ui", { value: undefined, configurable: true });
		return original.call(shadow, toolName);
	};
	proto.getRegisteredToolDefinition = bypass;
	Object.defineProperty(proto, RENDERER_BYPASS, {
		configurable: true,
		writable: true,
		value: { original, bypass } satisfies RendererBypassState,
	});
}

function restoreNativeRendererBypass(): void {
	const proto = (InteractiveMode as unknown as { prototype?: Record<PropertyKey, unknown> })?.prototype;
	if (!proto) return;
	const state = proto[RENDERER_BYPASS] as RendererBypassState | undefined;
	if (!state || proto.getRegisteredToolDefinition !== state.bypass) return;
	proto.getRegisteredToolDefinition = state.original;
	delete proto[RENDERER_BYPASS];
}

export default function (pi: any): void {
	installNativeRendererBypass();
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
		installNativeRendererBypass();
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
		restoreNativeRendererBypass();
		for (const timer of timers) clearInterval(timer);
		timers.clear();
	});
}
