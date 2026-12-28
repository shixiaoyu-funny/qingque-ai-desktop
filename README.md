# 青雀

[下载 Windows 版](https://github.com/shixiaoyu-funny/qingque-ai-desktop/releases/latest) · [反馈问题](https://github.com/shixiaoyu-funny/qingque-ai-desktop/issues) · Made by **shixiaoyu-funny** · [作者的 B 站主页](https://space.bilibili.com/517323821)

> 「你忙你的，我就在这儿。要是太卜大人来问……咱俩可一直都在认真干活啊。」

一只住在 Windows 桌面上的青雀。想聊天时，喊她一声。想安静做事时，让她在屏幕一角陪你摸会儿鱼。

**免费同人作品 · Windows x64 · 非官方**  
项目免费提供下载。AI 对话需要自行配置模型服务，服务商可能按用量收费。

## 接青雀回家

**从 v1.0.0 升级**　桌宠现在叫「青雀」，「再眯一刻」是睡衣套装名。安装版在新目录没有存档时会沿用旧版的本地存档。旧快捷方式仍指向旧程序，升级后请从新建的「青雀」快捷方式启动。

在本仓库的 **Releases** 里打开最新版本，展开 **Assets**，从下面两种方式里选一种。GitHub 自动生成的 Source code 压缩包供开发者使用。

| 下载文件 | 适合谁 | 怎么用 |
| --- | --- | --- |
| Qingque-Setup.exe | 希望在桌面或开始菜单找到她 | 运行安装程序，确认后从快捷方式启动 |
| Qingque-Portable.zip | 想先试试，或自己管理存档 | 完整解压到可写目录，再运行 Qingque.exe |
| SHA256SUMS.txt | 想检查文件是否和发布版一致 | 用 PowerShell 的 Get-FileHash 命令计算下载文件的 SHA-256，与对应行比对 |

不需要额外的下载器、激活码或付费群。遇到声称必须付费才能解锁的版本，请回本仓库核对。

## 第一次见面

1. **先挑身衣服。** 打开「装扮 → 衣橱」，从睡衣「再眯一刻」、居家、学院、都市、冬日和夜行六套里挑一套。上衣、下装和鞋履可以混搭，也可以换配色。喜欢固定穿搭的话，保持自动换装关闭即可。
2. **想聊天再接模型。** 打开「智能体 → 语言模型」，选择内置 DeepSeek，或新增兼容 OpenAI Chat Completions / Responses 的提供商。按服务商说明填写接口地址、模型名和自己的密钥。只想看她在桌面上眨眼、换衣服，可以跳过。
3. **试着喊她一声。** 比如「雀儿，我今天终于把那个 bug 修好了！」或者「今天有点累，陪我待会儿就好。」她会分条发消息。想聊聊仙舟往事，也可以在「智能体 → 青雀的人格」里查看角色资料开关。
4. **需要帮忙时再开权限。** 在「工具与权限」里按需开启应用启动、目录访问、窗口观察或鼠标操作。只想聊天可以一直关着。

## 隐私与安全

- 对话、设置和记忆保存在本机。使用 AI 时，消息、所附图片、相关历史和记忆等会发送给你选择的模型服务。请先了解该服务的数据政策。
- 开启相应工具后，截图和读取的文件内容也可能发给模型。截图可在没有逐次确认的情况下执行。只授权必要的目录，先关掉含有隐私的窗口。
- 模型可能说错话或点错位置。请勿让它处理付款、登录、删除或其他不可逆操作。
- 在「设置 → 打开数据目录」查看存档。聊天数据库和普通设置没有加密。请勿公开存档、备份、密钥或包含个人信息的截图。

## 更新与反馈

升级前先在「设置」里备份数据，再从托盘完全退出。便携版请解压到新目录，再把旧版的 QingqueData 文件夹复制过去。安装版和便携版使用独立的存档目录。

遇到问题，欢迎在 Issues 留下程序版本、Windows 版本、复现步骤和脱敏后的截图。请勿上传整个数据目录。

## 特别致谢

感谢 **Misakago（语核酱公益站）** 的 [LangCore Live2D Studio](https://github.com/Misakago/langcore-live2d-studio)。青雀早期的角色制作、分层适配和动态效果验证都得到了这套工作台的帮助。

感谢 [banana-live2d-player](https://github.com/banana-live2d/banana-live2d-player) 提供 WebGL2 角色渲染与动态表现支持。欢迎去这两个项目看看，也给喜欢的项目点颗 Star！更多信息见 [第三方致谢与源码](THIRD_PARTY.md)。

## 同人声明与转载说明

《青雀》是个人创作的非官方《崩坏：星穹铁道》同人桌宠，与米哈游无隶属、合作或代言关系。AI 生成的对话仅供娱乐，不代表官方设定或立场。

© 米哈游版权所有。《崩坏：星穹铁道》素材的权利归米哈游所有，其他内容的相关权利、利益均归各自所有者享有。

请参阅[《崩坏：星穹铁道》同人衍生作品创作指引 V3.0](https://www.bilibili.com/opus/1089707102255972370)，其中第三部分涉及非周边类同人创作。链接供查阅，项目未获官方背书。软件内可在「设置 → 关于青雀」查看声明与致谢。

© All rights reserved by miHoYo.  
Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Honkai: Star Rail belong to their respective owners.

本项目以非营利同人交流为目的。请分享原仓库链接。未经相应权利人许可，禁止将受保护的角色美术、服装图层及其他同人素材用于转卖、付费打包、付费群引流或其他营利活动。请勿冒充原作者或官方发布。

上述素材说明不限制软件许可证已授予的权利。项目使用的 [banana-live2d-player](https://github.com/banana-live2d/banana-live2d-player) 0.18.0 遵循 AGPL-3.0-only。其他第三方组件按各自许可证使用。涉及权利或署名问题，请通过仓库维护者的公开联系方式反馈。

## 从源码运行

在 Windows x64 上使用 Node.js 24 和 npm。克隆本仓库，在根目录依次执行以下命令。

```powershell
npm ci
npm run typecheck
npm test
npm run build
npm start
```

运行 npm run pack 可生成 Windows 安装版、便携版和 SHA-256 校验文件。输出位于 out-public-版本号 目录。请勿在有个人存档的目录内覆盖构建。

桌面端使用 Electron、React 和 TypeScript，SQLite 保存本地对话。青雀的角色资料通过本地 BM25 检索，无需额外的向量数据库。开发者可在 src 中查看角色渲染、衣橱、对话、记忆和工具权限实现。

自有程序代码采用 [AGPL-3.0-only](LICENSE)。另见 [美术素材说明](public/qingque/LICENSE.md) 和 [第三方组件与源码](THIRD_PARTY.md)。

## 最后，替青雀求颗星 ⭐

如果她陪你熬过一次加班，或者让你在等编译的时候笑了一下，拜托点一下右上角的 **Star** 吧。

> 「太卜大人问我今天干了什么，我就把这颗星拿给她看。你看，这不就有交代了嘛。」