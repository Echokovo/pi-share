// pi-libtui 没有自己的 settings 存储：appearance registry 挂在
// globalThis[Symbol.for("pi-libtui/appearance/v9")] 上，任何一份 libtui 副本
// 都读写同一状态，且 userMessageBubbles 在每次渲染时现读，所以这里写入即生效。
// 若之后卸载 @luan.sh/pi-collapse-transcript，需同步删除本文件。
import { configureTuiAppearance } from "../npm/node_modules/@luan.sh/pi-collapse-transcript/node_modules/@luan.sh/pi-libtui/src/appearance.ts";

const APPEARANCE = { userMessageBubbles: false, iconPack: "nerd-fonts" } as const;

export default function (pi: any): void {
	configureTuiAppearance(APPEARANCE);
	pi.on("session_start", () => configureTuiAppearance(APPEARANCE));
}
