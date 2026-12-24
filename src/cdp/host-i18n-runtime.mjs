/**
 * @file Antigravity 主窗口内置全量可选汉化引擎（CDP 宿主侧注入，不计入 dist/gemineko-hive.js 主包体）。
 * 设计准则：
 * 1. 保留 `Antigravity`、`Gemini`、`Claude`、`GPT` 等官方品牌与专业缩写原样，不误翻用户消息、Agent 正文与代码编辑器；
 * 2. 支持 4 档策略：`auto`（中文系统自动启用 `neko-zh`，海外英文环境完全关闭 `off` 零开销）、`neko-zh`（哈基米萌系中文）、`zh`（标准专业中文）、`off`（原版英文无损还原）；
 * 3. 使用 WeakMap 记录首次修改前的原始文本/属性，任何模式切换均先按原始英文重算，切回 `off` 完整恢复并断开 MutationObserver。
 */

/** 标准专业中文精确词条（覆盖顶栏、侧栏、Overview 浮卡、对话控制、输入栏、设置与插件弹窗） */
export const HOST_I18N_EXACT_ZH = {
  // 顶栏菜单（保留 Antigravity 原样）
  Workspace: '工作区',
  File: '文件',
  Edit: '编辑',
  Selection: '选择',
  View: '视图',
  Go: '转到',
  Run: '运行',
  Terminal: '终端',
  Help: '帮助',
  Window: '窗口',

  // 左侧栏导航与项目树
  'New Conversation': '新建对话',
  Automations: '自动化',
  Customizations: '自定义设置',
  Projects: '项目列表',
  'No conversations yet': '暂无对话',
  Settings: '设置',
  Search: '搜索',
  'Search conversations': '搜索对话',
  'Add Project': '添加项目',
  'Open Folder': '打开文件夹',
  'Open File': '打开文件',
  'Open Workspace': '打开工作区',
  'Search or enter a URL': '搜索或输入网址',
  'Opens the New Conversation screen for this project': '打开此项目的新建对话界面',
  'Edits the conversation title': '编辑对话标题',
  'Pin conversation': '置顶对话',
  'Unpin conversation': '取消置顶',
  'Archive conversation': '归档对话',
  'Delete conversation': '删除对话',

  // 悬浮 Overview 总览面板（截图 2 红圈重点区域）
  Overview: '总览',
  Review: '变更审查',
  Files: '文件',
  Plugins: '插件',
  Subagents: '子智能体',
  'Side Question': '支线提问',
  'Side Questions': '侧边追问',
  'Background Tasks': '后台任务',
  Artifacts: '产物文档',
  Customize: '自定义',
  'Customize Overview': '自定义总览',

  // 对话流与操作控件
  'Load older messages': '加载更早消息',
  'Conversation Log': '对话记录',
  'Agent said': '智能体回复',
  'You said': '你的提问',
  Copy: '复制',
  'Copy code': '复制代码',
  'Copy path': '复制路径',
  Copied: '已复制',
  Retry: '重试',
  Undo: '撤销',
  Redo: '重做',
  Revert: '回退到此步',
  Accept: '接受',
  'Accept all': '全部接受',
  'Accept All': '全部接受',
  Reject: '拒绝',
  'Reject all': '全部拒绝',
  'Reject All': '全部拒绝',
  Approve: '批准',
  Decline: '拒绝',
  Cancel: '取消',
  Stop: '停止',
  Continue: '继续',
  Proceed: '继续执行',
  Submit: '提交',
  'Open in editor': '在编辑器打开',
  'Open in Editor': '在编辑器打开',
  'View diff': '查看差异',
  'View Diff': '查看差异',
  'Review Changes': '审查变更',
  'Show more': '展开更多',
  'Show less': '收起',
  Collapse: '收起',
  Expand: '展开',
  'Expand all': '全部展开',
  'Collapse all': '全部收起',
  Split: '分屏视图',
  'Remote Control': '远程控制',
  Clear: '清空',
  Filter: '筛选',
  Refresh: '刷新',
  Reload: '重新加载',
  Restart: '重启',
  'Just now': '刚刚',
  'just now': '刚刚',

  // 输入栏、模型选择器与权限模式
  'Ask anything, @ to mention, / for actions': '随便问点什么，@ 提及文件，/ 呼出指令',
  'Ask anything...': '随便问点什么…',
  'Type a message...': '输入消息…',
  Orchestrator: '编排模式',
  Planning: '规划模式',
  Fast: '极速',
  Turbo: '极速涡轮',
  Permissions: '权限',
  'Always allow': '始终允许',
  'Always Allow': '始终允许',
  'Allow once': '仅本次允许',
  'Allow Once': '仅本次允许',
  'Ask every time': '每次询问',
  'Review Policy': '审批策略',
  'Terminal Execution Policy': '终端执行策略',
  Send: '发送',
  Voice: '语音',
  'Attach image': '附加图片',
  'Add context': '添加上下文',

  // 通用状态、设置弹窗与扩展面板
  General: '通用',
  Appearance: '外观',
  Theme: '主题',
  'Color Theme': '配色主题',
  Light: '浅色',
  Dark: '深色',
  System: '跟随系统',
  Account: '账号',
  Accounts: '账号管理',
  Shortcuts: '快捷键',
  'Keyboard Shortcuts': '键盘快捷键',
  Privacy: '隐私',
  Rules: '规则',
  Skills: '技能',
  Workflows: '工作流',
  Hooks: '钩子',
  Extensions: '扩展',
  Marketplace: '插件市场',
  Installed: '已安装',
  Enabled: '已启用',
  Disabled: '已停用',
  Enable: '启用',
  Disable: '停用',
  Install: '安装',
  Uninstall: '卸载',
  Update: '更新',
  Delete: '删除',
  Archive: '归档',
  Pin: '置顶',
  Unpin: '取消置顶',
  Rename: '重命名',
  Close: '关闭',
  Save: '保存',
  Reset: '重置',
  Apply: '应用',
  Confirm: '确认',
  Done: '完成',
  Running: '运行中',
  Waiting: '等待中',
  Completed: '已完成',
  Failed: '失败',
  Paused: '已暂停',
  Stopped: '已停止',
  Pending: '待处理',
  Thinking: '思考中',
  Working: '处理中',
  Reading: '读取中',
  Editing: '编辑中',
  Searching: '搜索中',
  Analyzing: '分析中',
  Analyzed: '分析完毕',
  All: '全部',
  Active: '活跃',
  Recent: '最近',
  'Browser Subagent': '浏览器子智能体',
  'Open the Swarm UI': '打开基米窝面板',

  // 空白首页与工作区上下文条
  'Where should we pick up?': '我们从哪里继续？',
  'This Computer': '本机电脑',
  'This computer': '本机电脑',
  'Local Checkout': '本地检出',
  'Configure Branches': '配置分支',
  Remote: '远程主机',
  'New project': '新建项目',
  'Add folder': '添加文件夹',

  // Settings 设置弹窗侧栏与全内页（通用 / 应用 / 通知 / 模型 / 浏览器 / 语音 / 输入框）
  Application: '应用程序',
  Notifications: '通知',
  Model: '模型',
  Models: '模型',
  'View Usage': '查看配额与用量',
  Browser: '浏览器',
  'Show All': '显示全部',
  'Not in Project': '未归属项目',
  Conversations: '对话列表',
  'Give Feedback': '提交反馈',
  Editor: '编辑器',
  Agent: '智能体',
  Agents: '智能体',
  Keybindings: '键位绑定',
  MCP: 'MCP',
  'MCP Servers': 'MCP 服务器',
  Integrations: '集成扩展',
  Billing: '账单',
  Usage: '用量统计',
  Subscription: '订阅',
  About: '关于',
  Advanced: '高级',
  Experimental: '实验功能',
  Storage: '存储',
  Cache: '缓存',
  Updates: '更新',
  'Configure agent execution, queued message delivery, and permissions.': '配置智能体执行策略、排队消息投递方式及权限控制。',
  'Interface Layout': '界面布局',
  'Knowledge Work': '知识工作',
  'Simplified interface for research, writing, and everyday tasks.': '适合调研、写作与日常办公的精简界面。',
  'Software Engineering': '软件工程',
  'Full interface for coding, developer tools, and managing agents.': '包含代码编写、开发工具与多智能体管理的完整界面。',
  'Configure what the agent can do in local and remote conversations.': '配置智能体在本地与远程对话中可执行的操作权限。',
  'Learn more.': '了解更多。',
  'Learn more': '了解更多',
  'Controls the actions the agent can take.': '控制智能体可以执行的本地操作。',
  'Controls permissions for remote conversations.': '控制远程对话中的权限策略。',
  'Input Box': '输入框',
  'Queued messages': '排队消息',
  'Configure when follow-up messages are sent.': '配置后续追加消息的发送时机。',
  'Keyboard shortcuts': '键盘快捷键',
  'Files Changed': '已变更文件',
  Queue: '排队',
  'Send Immediately': '立即发送',
  'Send message': '发送消息',
  'Choose which key sends a message in the chat composer.': '选择在输入框中发送消息的快捷键。',
  'Voice mode': '语音模式',
  'The voice used in Voice mode. Powered by Gemini Live.': '语音模式使用的音色（由 Gemini Live 驱动）。',
  'The voice used in Voice mode.': '语音模式使用的音色。',
  'Powered by Gemini Live.': '由 Gemini Live 驱动。',
  'Not set': '未设置',
  Change: '更改',
  Microphone: '麦克风',
  'Input device for voice mode and dictation.': '用于语音模式与语音听写的输入设备。',
  'System default': '系统默认',
  Volume: '音量',
  "How loud Antigravity's voice is.": '调节 Antigravity 语音播报的音量大小。',
  'Font Size': '字体大小',
  'Font Family': '字体族',
  'Zoom Level': '缩放比例',
  Language: '语言',
  'Auto-update': '自动更新',
  'Check for updates': '检查更新',
  'Launch at login': '开机自启',
  'Sound effects': '提示音效',
  'Desktop notifications': '桌面通知',
  'Notify when task completes': '任务完成时通知',
  'Notify when input is needed': '需要确认或输入时通知',
  'Default model': '默认模型',
  'Enabled models': '已启用模型',
  'Reasoning effort': '推理强度',
  'Reasoning Effort': '推理强度',
  'Thinking Effort': '思考深度',
  'Thinking effort': '思考深度',
  'Extra High': '极高',
  Max: '最高',
  High: '高',
  Medium: '中',
  Low: '低',
  Minimal: '极低',
  New: '上新',
  'Leaving Soon': '即将下线',
  Notice: '提示',
  Default: '默认',
  Custom: '自定义',
  Manage: '管理',
  Configure: '配置',
  Create: '创建',
  'Create new': '新建',
  'New rule': '新建规则',
  'New skill': '新建技能',
  'New workflow': '新建工作流',
  'New automation': '新建自动化',
  Global: '全局',
  Project: '项目',
  'Built-in': '内置',
  Community: '社区',
  'Search plugins...': '搜索插件…',
  'No results found': '未找到匹配结果',
  'Loading...': '加载中…',
  'Copied to clipboard': '已复制到剪贴板',
  'Reveal in File Explorer': '在文件资源管理器中显示',
  'Copy Relative Path': '复制相对路径',
  Stage: '暂存',
  Unstage: '取消暂存',
  Discard: '放弃更改',
  Commit: '提交',
  Push: '推送',
  Pull: '拉取',
  Diff: '差异',
  Changes: '变更',
  'Staged Changes': '已暂存变更',
  Untracked: '未跟踪',
  'No changes': '无变更',
  'All files': '全部文件',
  Modified: '已修改',
  Added: '已新增',
  Deleted: '已删除',
  'Sign in': '登录',
  'Sign out': '退出登录',
  'Log out': '退出登录',
  Profile: '个人资料',
  Quota: '配额',
  Context: '上下文',
  History: '历史记录',
  Export: '导出',
  Import: '导入',
  Backup: '备份',
  Restore: '恢复',
  'What should we build today?': '今天想构建什么？',
  'What can I help with?': '有什么我可以帮你的？',
  'Ready when you are.': '准备就绪，随时可以开始。',

  // 对话流折叠工具条
  Explored: '已探索',
  'Explored files': '已探索文件',
  'Ran command': '已运行命令',
  'Ran commands': '已运行命令',
  'Edited file': '已编辑文件',
  'Edited files': '已编辑文件',
  'Read file': '已读取文件',
  'Read files': '已读取文件',

  // Models & Usage（模型与配额）
  'Models & Usage': '模型与配额',
  'Manage your model quota and credits.': '管理你的模型配额与 AI 额度。',
  'Refresh quota and credits data': '刷新配额与额度数据',
  'No quota information available.': '暂无可用配额信息。',
  Plan: '订阅方案',
  'Your plan:': '当前方案：',
  Upgrade: '升级',
  'Model Credits': '模型额度',
  'Enable AI credit overages': '启用 AI 额度超额抵扣',
  "When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.": '开启后，当模型配额耗尽时，Antigravity 将使用你的 AI 额度继续响应请求（始终优先消耗模型配额）。',
  'Available AI credits:': '可用 AI 额度：',
  'See Activity': '查看明细',
  'Get More AI Credits': '获取更多 AI 额度',
  'Model Quota': '模型配额',
  'For Antigravity Business consumption options, see': '关于 Antigravity Business 用量选项，请参阅',
  'Orchestrator Settings': '编排器设置',
  'Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.': '选择编排器使用的模型组合：更强的规划模型搭配更快的执行模型，可用更少 Token 获得高质量产出。',
  'Model selection': '模型选择',
  'Default uses server-managed routing and Orchestrator quota. Custom pins specific models for orchestration and execution.': '默认模式由服务端自动路由并使用编排器配额；自定义模式可为规划与执行固定指定模型。',
  'Orchestrator model selection': '编排器模型选择',
  'Orchestrator Model': '规划编排模型',
  'Offloads routine steps to a faster executor. Same quality, fewer tokens used.': '将常规步骤分流给更快的执行模型：同等质量，更省 Token。',
  'Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.': '负责规划任务、制定设计决策与复核结果，建议选择旗舰模型（也可在单次对话的模型菜单中按需切换）。',
  'Executor Model': '代码执行模型',
  'Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.': '负责按计划检索、编辑、构建与验证，建议选择更快更轻量的模型。',
  'Gemini Models': 'Gemini 模型',
  'Claude and GPT models': 'Claude 与 GPT 模型',
  'Weekly Limit Remaining': '每周剩余配额',
  'Five Hour Limit Remaining': '5 小时剩余配额',

  // Appearance（外观）
  Chat: '对话',
  'Chat Layout': '对话布局',
  Accessibility: '无障碍辅助',
  'Conversation steps': '对话步骤详情',
  'Choose how much detail is shown during a conversation.': '选择对话过程中展示的步骤详细程度。',
  Verbose: '详细',
  'Custom context menus': '自定义右键菜单',
  'Replace the default browser right-click menu with quick actions.': '使用快捷操作菜单替代默认浏览器右键菜单。',
  'Screen reader mode': '屏幕阅读器模式',
  'Optimize the interface and terminal output for screen readers.': '针对屏幕阅读器优化界面与终端输出。',
  'Conversation width': '对话区宽度',
  'Configure the maximum width of the conversation panel.': '配置对话面板的最大内容宽度。',
  Narrow: '窄',
  Wide: '宽',
  Fill: '铺满',
  'Terminal placement': '终端位置',
  'Choose where terminal sessions appear.': '选择终端会话显示的面板位置。',
  'Bottom Panel': '底部面板',
  'Side Panel': '侧边面板',
  'Side Panel Preview': '侧边栏预览',
  'Markdown artifact width': 'Markdown 产物宽度',
  'Configure the default width of markdown artifacts.': '配置 Markdown 文档产物的默认显示宽度。',
  'Context and quota indicator': '上下文与配额指示器',
  'Show how full the context window is next to the send button. Click it for a breakdown and to see your model quota.': '在发送按钮旁显示上下文窗口占用率，点击可查看详细构成与模型配额。',

  // Notifications & Sound（通知与音效）
  'Manage your notification preferences.': '管理通知与提示偏好。',
  Sound: '音效',
  'Chime volume': '提示音音量',
  'Set the volume of agent sounds.': '调节智能体提示音音量。',
  'Enable sounds for agent': '开启智能体提示音',
  'Play a sound when your action is needed or the agent finishes.': '在需要你确认或任务完成时播放提示音。',
  'Enable notifications for agent': '开启智能体系统通知',
  'Show system notifications when your action is needed or the agent finishes.': '在需要你确认或任务完成时发送系统桌面通知。',

  // Browser（浏览器）
  'Built-in Browser': '内置浏览器',
  'Open links in': '链接打开方式',
  'Choose where links open by default when clicked.': '选择点击链接时的默认打开位置。',
  'New Tab': '新标签页',
  'External Browser': '外部浏览器',
  'Download location': '下载保存路径',
  'Enable browser agent': '启用浏览器智能体',
  'Browser JavaScript execution policy': '浏览器 JavaScript 执行策略',
  'Controls whether the agent can run custom JavaScript to automate complex browser actions.': '控制智能体是否允许执行自定义 JavaScript 以完成复杂浏览器自动化操作。',
  'Block all browser JavaScript execution.': '拦截所有浏览器 JavaScript 执行。',
  'Prompt for approval before running browser scripts.': '运行浏览器脚本前均需请求确认。',
  'Allow full browser script execution without prompting.': '允许直接执行浏览器脚本，不再弹窗询问。',

  // Application & Terminal（应用程序与终端）
  App: '应用',
  Workspaces: '工作区',
  Environments: '环境',
  Developer: '开发者',
  'Prevent sleep': '防止系统休眠',
  'Prevent the computer from sleeping while the app is running.': '在应用运行期间阻止电脑自动休眠。',
  'Keep in menu bar': '常驻菜单栏/托盘',
  'Keep the app accessible from the menu bar and running in the background when all windows are closed.': '关闭全部窗口后保持应用在后台运行并可从托盘快速唤起。',
  'Automatic check for updates': '自动检查更新',
  'Automatically prompt you to restart the app when a new update is available. When disabled, you can check for updates manually from the app menu.': '发现新版本时自动提示重启更新；关闭后可在应用菜单手动检查。',
  'Enable Remote Control': '启用远程控制',
  'Manage your conversations from the companion website.': '支持通过配套网页端远程管理你的对话。',
  Nickname: '设备昵称',
  'A nickname for identifying this application in the companion website. Changing this will restart the connection.': '用于在配套网页端识别当前设备的昵称（修改后会重连服务）。',
  'Default workspace VCS': '默认工作区版本控制 (VCS)',
  'Command setup script': '命令前置初始化脚本',
  'A shell setup script run before every command the agent executes.': '智能体每次执行终端命令前都会运行的 Shell 初始化脚本。',
  'Enable terminal sandbox': '启用终端沙箱',
  'Run terminal commands with sandbox restrictions.': '在沙箱隔离限制下运行终端命令。',
  'Terminal command auto execution': '终端命令自动执行策略',
  'Always Proceed': '始终自动放行',
  Auto: '自动',
  'Request Review': '请求审阅确认',
  'Proceed in Sandbox': '沙箱内自动放行',
  'Terminal commands automatically proceed inside the sandbox. A command that needs to leave the sandbox proceeds only if an agent judges it reversible, and otherwise requests review.': '沙箱内的终端命令自动放行；需要突破沙箱的命令仅在智能体判定可逆时继续，否则请求确认。',
  'The agent always asks for confirmation before executing terminal commands (except those in the Allow list).': '智能体在执行终端命令前始终请求确认（白名单内的命令除外）。',
  'Terminal command automatically proceeds if the command runs inside the sandbox. Otherwise, it requests review.': '命令在沙箱内执行时自动放行，否则请求确认。',
  'Interrupt the agent and send immediately.': '打断智能体当前步骤并立即发送。',
  'Queue until after the current turn.': '加入队列，等本轮结束后发送。',
  'Enter to send': '按 Enter 发送',
  "Send messages with the keyboard's Enter key instead of starting a new line.": '按 Enter 键直接发送消息，而非换行。',
  'Include Jetski default customizations': '包含默认内置定制项',
  'Include default customizations, such as default skills.': '包含默认技能等官方内置定制内容。',
  'Telemetry is turned off for your account.': '你的账号已关闭遥测数据上报。',
  'This setting is turned off for your account.': '此设置已在你的账号中关闭。',
  'Provide Feedback': '提供反馈',

  // Keybindings（快捷键动作名，保留 Ctrl/Shift/Alt/Enter/Tab/Esc 按键名不翻译）
  'Open Keyboard Shortcuts': '打开快捷键设置',
  'Toggle Sidebar': '切换侧边栏',
  'Copy Conversation Markdown': '复制对话 Markdown',
  'Archive This Conversation': '归档此对话',
  'Pin This Conversation': '置顶此对话',
  'Unpin This Conversation': '取消置顶此对话',
  'Find in Conversation': '在对话中查找',
  'Jump to Previous Prompt': '跳转到上一条提问',
  'Jump to Next Prompt': '跳转到下一条提问',
  'Mark All as Read': '全部标为已读',
  'Mark This Conversation as Read': '将此对话标为已读',
  'Mark This Conversation as Unread': '将此对话标为未读',
  'Rename This Conversation': '重命名此对话',
  'Move to New Group': '移动到新分组',
  'Remove from Group': '从分组移除',
  'Move Conversation Up': '上移对话',
  'Move Conversation Down': '下移对话',
  'Copy Conversation ID': '复制对话 ID',
  'Copy Trajectory ID': '复制轨迹 ID',
  'Download Diagnostics': '下载诊断日志',
  'Toggle Between Light/Dark Themes': '切换浅色/深色主题',
  'Switch to This Computer': '切换到本机电脑',
  'Previous Side Panel Tab': '上一个侧边栏标签页',
  'Next Side Panel Tab': '下一个侧边栏标签页',
  'Collapse All Folders': '折叠所有文件夹',
  'Expand All Folders': '展开所有文件夹',
  'Select All': '全选',
  'Cancel Generation': '取消生成',
  'Submit Prompt (Alternate to Enter)': '提交提问（Enter 备选快捷键）',
  'Terminal: Add to Chat': '终端：添加到对话',

  // 侧边栏分组、时间段、操作菜单与页脚扩展
  Inbox: '收件箱',
  Pinned: '已置顶',
  Archived: '已归档',
  Starred: '已标星',
  Groups: '分组',
  'New Group': '新建分组',
  'Rename Group': '重命名分组',
  'Delete Group': '删除分组',
  Ungroup: '移出分组',
  'New Chat': '新建对话',
  'All Conversations': '全部对话',
  'Recent Conversations': '最近对话',
  'Filter conversations': '筛选对话',
  'Sort by': '排序方式',
  Newest: '最新',
  Oldest: '最早',
  'Recently updated': '最近更新',
  Today: '今天',
  Yesterday: '昨天',
  'Previous 7 Days': '近 7 天',
  'Previous 30 Days': '近 30 天',
  'This Week': '本周',
  'This Month': '本月',
  Older: '更早',
  'Mark as read': '标为已读',
  'Mark as unread': '标为未读',
  'Mark all as read': '全部标为已读',
  Duplicate: '创建副本',
  Share: '分享',
  'Copy link': '复制链接',
  'Open in New Window': '在新窗口打开',
  'Remove Project': '移除项目',
  'Open in Terminal': '在终端打开',
  'Reveal in Explorer': '在资源管理器中显示',
  'Show in Finder': '在 Finder 中显示',
  'More options': '更多选项',
  'More actions': '更多操作',
  'Collapse sidebar': '收起侧边栏',
  'Expand sidebar': '展开侧边栏',
  'Hide sidebar': '隐藏侧边栏',
  'Show sidebar': '显示侧边栏',
  'New Worktree': '新建工作树',
  Worktrees: '工作树',
  Branches: '分支列表',
  'Current branch': '当前分支',
  'Switch branch': '切换分支',
  'Create branch': '创建分支',
  'No projects yet': '暂无项目',
  'Open a project to get started': '打开一个项目开始工作',
  'Upgrade Plan': '升级订阅方案',
  'Manage Account': '管理账号',
  Documentation: '官方文档',
  Docs: '文档',
  Changelog: '更新日志',
  'Release Notes': '版本说明',
  'Report a Bug': '反馈问题',
  'Report Issue': '提交问题',
  'Help & Support': '帮助与支持',
  'Terms of Service': '服务条款',
  'Privacy Policy': '隐私政策',
  'Check for Updates': '检查更新',
  'Update Available': '发现新版本',
  'Restart to Update': '重启以更新',
  "What's New": '新特性',

  // 顶栏菜单、侧边面板与终端标签
  Swarm: '蜂巢协同',
  'Swarm Board': '蜂巢消息板',
  'Agent Manager': '智能体管理',
  Preview: '预览',
  Console: '控制台',
  Output: '输出',
  Problems: '问题',
  'Debug Console': '调试控制台',
  Ports: '端口',
  Git: 'Git',
  'Source Control': '源代码管理',
  Timeline: '时间线',
  Outline: '大纲',
  Explorer: '资源管理器',
  Code: '代码',
  Tasks: '任务列表',
  Steps: '执行步骤',
  Walkthrough: '走查报告',
  'Implementation Plan': '实施计划',
  'Task List': '任务清单',
  Notes: '笔记',
  'Open Terminal': '打开终端',
  'New Terminal': '新建终端',
  'Split Terminal': '拆分终端',
  'Kill Terminal': '关闭终端',
  'Clear Terminal': '清空终端',
  'Toggle Terminal': '切换终端',
  'Toggle Panel': '切换面板',
  'Toggle Side Panel': '切换侧边面板',
  'Close Tab': '关闭标签页',
  'Close All': '全部关闭',
  'Close Others': '关闭其他',
  'Close Panel': '关闭面板',
  Maximize: '最大化',
  Minimize: '最小化',
  'Full Screen': '全屏',
  'Pop out': '弹出独立窗',
  Dock: '停靠',
  Undock: '取消停靠',
  'New Window': '新建窗口',
  'New File': '新建文件',
  'New Folder': '新建文件夹',
  'Save All': '全部保存',
  'Save As...': '另存为…',
  'Auto Save': '自动保存',
  Preferences: '偏好设置',
  Quit: '退出',
  Exit: '退出',
  Cut: '剪切',
  Paste: '粘贴',
  Find: '查找',
  Replace: '替换',
  'Find in Files': '在文件中查找',
  'Replace in Files': '在文件中替换',
  'Command Palette': '命令面板',
  'Zoom In': '放大',
  'Zoom Out': '缩小',
  'Reset Zoom': '重置缩放',
  'Developer Tools': '开发者工具',
  'Toggle Developer Tools': '切换开发者工具',
  'Reload Window': '重新加载窗口',

  // 对话流工具条、思考过程、权限审批与输入栏扩展
  Searched: '已搜索',
  'Searched web': '已搜索网页',
  'Searched files': '已搜索文件',
  'Searched codebase': '已检索代码库',
  Listed: '已列出',
  'Listed files': '已列出文件',
  'Listed directory': '已列出目录',
  Viewed: '已查看',
  'Viewed file': '已查看文件',
  'Viewed image': '已查看图片',
  Created: '已创建',
  'Created file': '已创建文件',
  Updated: '已更新',
  'Updated file': '已更新文件',
  'Deleted file': '已删除文件',
  Wrote: '已写入',
  'Wrote file': '已写入文件',
  Patched: '已修补',
  Moved: '已移动',
  Renamed: '已重命名',
  Fetched: '已获取',
  'Fetched URL': '已抓取网页',
  Checked: '已检查',
  Verified: '已验证',
  Built: '已构建',
  Tested: '已测试',
  'Called tool': '已调用工具',
  'Used tool': '已使用工具',
  'Thinking...': '思考中…',
  'Generating...': '生成中…',
  'Responding...': '回复中…',
  'Executing...': '执行中…',
  'Searching...': '搜索中…',
  Thought: '思考过程',
  'Show thinking': '展开思考过程',
  'Hide thinking': '收起思考过程',
  'Show details': '查看详情',
  'Hide details': '隐藏详情',
  'Show output': '查看输出',
  'Hide output': '隐藏输出',
  'Show diff': '查看差异',
  'Hide diff': '隐藏差异',
  'View output': '查看输出',
  'View file': '查看文件',
  'Open file': '打开文件',
  'View artifact': '查看产物',
  'Open artifact': '打开产物',
  Allow: '允许',
  Deny: '拒绝',
  'Always Allow for This Project': '此项目始终允许',
  'Always Allow for This Workspace': '此工作区始终允许',
  'Allow for this session': '本次会话允许',
  'Allow This Time': '仅本次允许',
  'Deny Once': '本次拒绝',
  'Review & Approve': '审阅并批准',
  'Approve & Run': '批准并运行',
  'Run Command': '运行命令',
  Skip: '跳过',
  Dismiss: '忽略',
  'Got it': '知道了',
  OK: '确定',
  Yes: '是',
  No: '否',
  Keep: '保留',
  'Keep All': '全部保留',
  'Discard All': '全部放弃',
  'Revert All': '全部回退',
  'Apply Changes': '应用变更',
  'Undo Changes': '撤销变更',
  'Accept Changes': '接受变更',
  'Reject Changes': '拒绝变更',
  'Open Diff': '打开差异对比',
  'Follow up': '继续追问',
  Regenerate: '重新生成',
  'Edit message': '编辑消息',
  'Copy message': '复制消息',
  'Branch from here': '从此处分叉',
  'Retry from here': '从此处重试',
  'Attach file': '附加文件',
  'Attach files': '附加文件',
  'Upload image': '上传图片',
  'Add file': '添加文件',
  'Mention file': '提及文件',
  'Slash commands': '斜杠指令',
  'Voice input': '语音输入',
  'Start voice': '开始语音',
  'Stop voice': '停止语音',
  'Stop generating': '停止生成',
  'Queue message': '加入发送队列',
  'Send now': '立即发送',
  Queued: '排队中',
  Steering: '实时引导',
  'Context window': '上下文窗口',
  'Context usage': '上下文占用',
  'Compacting context...': '正在压缩上下文…',
  'Context compacted': '上下文已压缩',
  'Auto-compacting...': '自动压缩上下文中…',
  'Summarized conversation': '已压缩总结对话',
  'New thread': '新话题',
  'No changes yet': '暂无变更',

  // Customizations / Automations / Plugins / MCP / Swarm / Review / Settings 补全
  'Global Rules': '全局规则',
  'Workspace Rules': '工作区规则',
  'Project Rules': '项目规则',
  'User Rules': '用户规则',
  'Global Skills': '全局技能',
  'Workspace Skills': '工作区技能',
  'Project Skills': '项目技能',
  'Add MCP Server': '添加 MCP 服务器',
  'Configure MCP': '配置 MCP',
  'Manage MCP Servers': '管理 MCP 服务器',
  'Slash Commands': '斜杠指令',
  Memories: '长期记忆',
  'Add Rule': '添加规则',
  'Add Skill': '添加技能',
  'Add Hook': '添加钩子',
  'Add Workflow': '添加工作流',
  'Create Rule': '创建规则',
  'Create Skill': '创建技能',
  'Create Automation': '创建自动化',
  'Refresh List': '刷新列表',
  'No rules yet': '暂无规则',
  'No skills yet': '暂无技能',
  'No workflows yet': '暂无工作流',
  'No automations yet': '暂无自动化任务',
  'No plugins installed': '暂未安装插件',
  'No MCP servers configured': '暂未配置 MCP 服务器',
  'No subagents running': '暂无运行中的子智能体',
  'No background tasks': '暂无后台任务',
  'No artifacts yet': '暂无产物文档',
  'No side questions yet': '暂无支线提问',
  Connected: '已连接',
  Disconnected: '已断开',
  'Connecting...': '连接中…',
  Error: '错误',
  Healthy: '运行正常',
  Idle: '空闲',
  Offline: '离线',
  Online: '在线',
  'Syncing...': '同步中…',
  Synced: '已同步',
  Browse: '浏览发现',
  Featured: '精选推荐',
  Official: '官方认证',
  Popular: '热门插件',
  Categories: '分类浏览',
  'Install Plugin': '安装插件',
  'Update All': '全部更新',
  Reinstall: '重新安装',
  'Configure Plugin': '配置插件',
  'Plugin Settings': '插件设置',
  Tools: '工具',
  Resources: '资源',
  Prompts: '提示词',
  Version: '版本',
  Author: '作者',
  Homepage: '主页',
  Repository: '代码仓库',
  'Disable Plugin': '停用插件',
  'Enable Plugin': '启用插件',
  'Uninstall Plugin': '卸载插件',
  'Sign in to connect': '登录以连接',
  'Connected Accounts': '已关联账号',
  Reconnect: '重新连接',
  Disconnect: '断开连接',
  Schedule: '定时计划',
  Recurring: '周期执行',
  'One-time': '单次执行',
  'Run Now': '立即运行',
  Pause: '暂停',
  Resume: '继续运行',
  'Last Run': '上次运行',
  'Next Run': '下次运行',
  'Run History': '运行记录',
  Trigger: '触发器',
  Interval: '执行间隔',
  'Every day': '每天',
  'Every week': '每周',
  'Every hour': '每小时',
  Inactive: '未激活',
  Coordinator: '协调总控',
  Worker: '执行成员',
  Workers: '成员列表',
  'Message Board': '消息板',
  Broadcast: '全体广播',
  'Direct Message': '私信',
  Status: '状态',
  Shared: '共享工作区',
  Branched: '独立分支',
  Inherited: '继承工作区',
  'Spawn Worker': '派出成员',
  'Stop Worker': '停止成员',
  'Switch Model': '切换模型',
  'Dark Mode': '深色模式',
  'Light Mode': '浅色模式',
  'Auto (System)': '自动（跟随系统）',
  Compact: '紧凑',
  Comfortable: '舒适',
  Spacious: '宽松',
  Standard: '标准',
  On: '开启',
  Off: '关闭',
  Always: '始终',
  Never: '从不',
  Ask: '询问',
  Manual: '手动',
  Automatic: '自动',
  'Save Changes': '保存更改',
  'Reset to Default': '恢复默认',
  'Reset to Defaults': '恢复全部默认',
  'Restore Defaults': '还原默认设置',
  'Import Settings': '导入设置',
  'Export Settings': '导出设置',
  'Clear Cache': '清理缓存',
  'Clear History': '清空历史',
  'Check Now': '立即检查',
  'Up to date': '已是最新',
  'Manage Subscription': '管理订阅',
  'View Billing': '查看账单',
  'Usage Details': '用量明细',
  'Token Usage': 'Token 用量',
  'Rate Limits': '速率限额',
  'Quota Reset': '配额重置',
  'Refresh Quota': '刷新配额',
  'Privacy Mode': '隐私模式',
  Telemetry: '遥测统计',
  Diagnostics: '诊断信息',
  Logs: '运行日志',
  'Open Logs Folder': '打开日志目录',
  'Open Config Folder': '打开配置目录',
  'Open Settings': '打开设置',
  'Modified files': '已修改文件',
  'Changed files': '已变更文件',
  'Untracked files': '未跟踪文件',
  'All changes': '全部变更',
  Staged: '已暂存',
  Unstaged: '未暂存',
  Additions: '新增行',
  Deletions: '删除行',
  'Commit message': '提交说明',
  'Generate commit message': '生成提交说明',
  'Commit & Push': '提交并推送',
  'Create PR': '创建 PR',
  'Pull Request': '拉取请求',
  'Open in VS Code': '在 VS Code 打开',
  'Open in IDE': '在 IDE 打开',
  'Copy Diff': '复制差异',
  'Inline Diff': '行内对比',
  'Side-by-Side': '并排对比',
  Unified: '合并视图',
  'Split View': '分屏对比',
  'Wrap Lines': '自动换行',
  'Word Wrap': '自动换行',
  // Antigravity v2.37 - v2.38 新增词条（API Key 模式、上下文明细、订阅配额与自动化调度）
  'Using your Gemini API key': '正在使用你的 Gemini API Key',
  'Manage API Key': '管理 API Key',
  'Manage your API key': '管理你的 API Key',
  'Context Window': '上下文窗口',
  'Instructions and tools': '指令与工具',
  'Not available on your plan': '当前方案不可用',
  'Upgrade for access': '升级方案以使用',
  'Upgrade to AI Pro': '升级至 AI Pro',
  'Upgrade to AI Ultra': '升级至 AI Ultra',
  'Starter Quota': '基础配额',
  'Higher limits on AI Pro': 'AI Pro 享更高限额',
  'Higher limits on AI Ultra': 'AI Ultra 享更高限额',
  'Default (Gemini Pro)': '默认（Gemini Pro）',
  "The Orchestrator's own planner": '编排器内置规划核心',
  'Refreshing...': '正在刷新…',
  'Refreshing…': '正在刷新…',
  'Hide name and email': '隐藏姓名与邮箱',
  'Hide snow': '隐藏飘雪特效',
  'Hide Seasonal Touches': '隐藏节日装饰',
  'Runs in': '运行位置',
  'Same conversation each run': '每次在当前对话运行',
  'New conversation each run': '每次新建对话运行',
  'Next refresh': '下次重置',
  'Quota usage': '配额用量',
};

/** 哈基米萌系中文精确覆盖词条（在标准中文基础上做二次元猫窝趣味化，兼顾高辨识度与紧凑宽度） */
export const HOST_I18N_EXACT_NEKO = {
  ...HOST_I18N_EXACT_ZH,
  // 顶栏菜单
  Workspace: '工作窝',
  File: '卷宗',
  Edit: '修整',
  Selection: '圈选',
  View: '喵视角',
  Go: '传送',
  Run: '开跑',
  Terminal: '喵令终端',
  Help: '求救喵',
  Window: '喵窗',

  // 左侧栏导航、会话列表与项目树
  'New Conversation': '开启新喵聊',
  'New Chat': '开启新喵聊',
  Automations: '自动托管喵',
  Customizations: '猫窝装扮',
  Projects: '猫窝项目',
  'No conversations yet': '还没有开聊喵',
  Settings: '猫窝设置',
  Search: '寻宝搜索',
  'Search conversations': '翻找历史喵聊',
  'Search or enter a URL': '搜索工作区或输入网址…',
  'Add Project': '新添猫窝项目',
  'New project': '新添猫窝项目',
  'Add folder': '抱入文件夹',
  'Open Folder': '打开文件夹喵',
  'Open File': '打开文件',
  'Open Workspace': '打开工作窝',
  'Opens the New Conversation screen for this project': '给这个猫窝项目开启新喵聊~',
  'Edits the conversation title': '给这条喵聊改个名~',
  'Pin conversation': '钉在窝顶喵',
  'Unpin conversation': '取消窝顶钉选',
  'Archive conversation': '收进猫箱归档',
  'Delete conversation': '丢进猫砂盆',
  'Show All': '全摊开看喵',
  'Not in Project': '散养喵聊',
  Conversations: '喵聊列表',
  'All Conversations': '全部喵聊',
  'Recent Conversations': '最近喵聊',
  'Filter conversations': '筛筛历史喵聊',
  'Give Feedback': '给猫窝提建议',
  'Provide Feedback': '给猫窝提建议',
  Inbox: '猫窝信箱',
  Pinned: '窝顶置顶',
  Archived: '猫箱归档',
  Starred: '小星星收藏',
  Groups: '猫窝分组',
  'New Group': '新建猫组',
  'Rename Group': '重命名猫组',
  'Delete Group': '解散猫组',
  Ungroup: '移出猫组',
  Today: '今天喵',
  Yesterday: '昨天喵',
  'Previous 7 Days': '近 7 天爪印',
  'Previous 30 Days': '近 30 天爪印',
  'This Week': '本周爪印',
  'This Month': '本月爪印',
  Older: '更早的爪印',
  'Mark as read': '爪印已读',
  'Mark as unread': '标为未读喵',
  'Mark all as read': '全部标已读喵',
  'No projects yet': '猫窝里还没有项目喵',
  'Open a project to get started': '先抱一个项目进猫窝开工吧喵~',
  'Remove Project': '移出猫窝',
  'Open in Terminal': '在喵令终端打开',
  'More options': '更多小开关',
  'More actions': '更多爪印操作',
  'Collapse sidebar': '收起猫窝侧栏',
  'Expand sidebar': '展开猫窝侧栏',
  'Hide sidebar': '藏起猫窝侧栏',
  'Show sidebar': '唤出猫窝侧栏',
  'Upgrade Plan': '升级猫窝套餐',
  'Manage Account': '打理喵主账号',
  'Check for Updates': '嗅探新版本',
  'Check for updates': '嗅探新版本',
  'Update Available': '嗅到新版本啦',
  'Restart to Update': '重启换新毛喵',
  "What's New": '猫窝上新啦',
  'Report a Bug': '抓虫上报喵',
  'Report Issue': '抓虫上报喵',
  'New Worktree': '新开猫树枝',
  Worktrees: '猫树工作枝',
  Branches: '代码分支枝',
  'Current branch': '当前落脚分支',
  'Switch branch': '跳去别的分支',
  'Create branch': '新抽一根分支',

  // 悬浮 Overview 总览面板与侧边面板
  Overview: '猫窝总览',
  'Customize Overview': '装扮猫窝总览',
  Review: '爪印审阅',
  Files: '仓库文件',
  Plugins: '猫窝插件',
  Subagents: '蜂巢小猫',
  'Side Question': '支线快问喵',
  'Side Questions': '悄悄插嘴',
  'Remote Control': '远程托管',
  Split: '分屏视图',
  'Background Tasks': '后台打工喵',
  Artifacts: '喵爪手稿',
  Customize: '整理面板',
  Swarm: '哈基米蜂巢',
  'Swarm Board': '蜂巢喵言板',
  'Agent Manager': '小猫总管台',
  Preview: '实时预览窗',
  Console: '喵控台',
  Output: '吐出的日志',
  Problems: '抓到的虫子',
  'Source Control': '爪印版本库',
  Timeline: '时光爪印线',
  Tasks: '猫猫任务单',
  'Task List': '猫猫任务单',
  Steps: '打工步骤',
  Walkthrough: '完工走查卷',
  'Implementation Plan': '军师作战图',

  // 对话流与操作控件
  'Load older messages': '翻看更早猫爪印',
  'Conversation Log': '喵聊记录',
  'Agent said': '哈基米回复',
  'You said': '主人说',
  Copy: '复制喵',
  'Copy code': '叼走代码',
  'Copy path': '复制路径',
  Copied: '叼走啦喵',
  'Copied to clipboard': '已叼进剪贴板喵~',
  Retry: '再试一爪',
  Undo: '撤回一爪',
  Redo: '重来一爪',
  Revert: '时光倒流喵',
  Accept: '放行喵',
  'Accept all': '全部放行喵',
  'Accept All': '全部放行喵',
  Reject: '打回喵',
  'Reject all': '全部打回喵',
  'Reject All': '全部打回喵',
  Approve: '准奏喵',
  Decline: '哒咩喵',
  Allow: '放行喵',
  Deny: '哒咩喵',
  'Always allow': '以后都放行喵',
  'Always Allow': '以后都放行喵',
  'Allow once': '仅放行这一次',
  'Allow Once': '仅放行这一次',
  'Allow This Time': '仅放行这一次',
  'Allow for this session': '本轮喵聊都放行',
  'Always Allow for This Project': '本项目一直放行喵',
  'Always Allow for This Workspace': '本工作窝一直放行喵',
  'Deny Once': '这次先哒咩',
  'Review & Approve': '审阅并准奏喵',
  'Approve & Run': '准奏并开跑喵',
  'Run Command': '跑这条喵令',
  Cancel: '算了喵',
  Stop: '急刹喵',
  'Stop generating': '快停爪喵',
  'Cancel Generation': '打断施法喵',
  Continue: '接着冲喵',
  Proceed: '继续推进喵',
  Submit: '拍爪提交',
  Skip: '先跳过喵',
  Dismiss: '收起来喵',
  'Got it': '明白啦喵',
  Keep: '留着喵',
  'Keep All': '全留着喵',
  'Discard All': '全丢掉喵',
  'Revert All': '全倒流喵',
  'Apply Changes': '盖爪生效喵',
  'Undo Changes': '撤回爪印喵',
  'Accept Changes': '全收下喵',
  'Reject Changes': '全打回喵',
  'Open in editor': '去编辑器瞧瞧',
  'Open in Editor': '去编辑器瞧瞧',
  'View diff': '对比爪印差异',
  'View Diff': '对比爪印差异',
  'Open Diff': '展开爪印对比',
  'Review Changes': '检查改动爪印',
  'Show more': '展开更多喵',
  'Show less': '收起尾巴',
  Collapse: '收起来',
  Expand: '摊开看',
  'Expand all': '全部摊开喵',
  'Collapse all': '全部蜷起来',
  Clear: '扫干净',
  Filter: '筛一筛',
  Refresh: '抖毛刷新',
  Reload: '重装醒醒脑',
  Restart: '重启猫窝',
  'Follow up': '接着追问喵',
  Regenerate: '换一爪重写',
  'Edit message': '改改这句话',
  'Copy message': '叼走整条话',
  'Branch from here': '从这分出平行窝',
  'Retry from here': '从这重新来过喵',
  'Just now': '刚才喵',
  'just now': '刚才喵',

  // 输入栏、模型选择器与权限模式
  'Ask anything, @ to mention, / for actions': '问点啥都行喵~ @ 提及文件，/ 召唤指令 ✦',
  'Ask anything...': '想让哈基米干点啥喵…',
  'Type a message...': '给哈基米捎句话喵…',
  Orchestrator: '总管编排喵',
  Planning: '军师规划中',
  Fast: '闪电冲刺',
  Turbo: '涡轮飙车喵',
  Permissions: '猫爪权限',
  'Review Policy': '审批守则喵',
  'Terminal Execution Policy': '喵令放行策略',
  Send: '发出去喵',
  'Send now': '立刻插队发喵',
  'Send Immediately': '立刻发喵',
  Queue: '乖乖排队',
  Queued: '猫队等候中',
  'Queue message': '放进排队小篮子',
  Steering: '空中拽尾巴引导',
  Voice: '喵声语音',
  'Voice input': '对着猫耳说话',
  'Start voice': '开启喵声通话',
  'Stop voice': '挂断喵声通话',
  'Attach image': '递一张图喵',
  'Attach file': '递个文件喵',
  'Attach files': '递几个文件喵',
  'Upload image': '喂一张图喵',
  'Add context': '塞点上下文喵',
  'Add file': '添个文件喵',
  'Mention file': '@ 拎出文件',
  'Slash commands': '召唤斜杠魔法',
  'Context window': '猫脑记忆槽',
  'Context usage': '猫脑占用量',
  'Compacting context...': '正在揉捏压缩记忆喵…',
  'Context compacted': '猫脑记忆已压缩整理好喵',
  'Auto-compacting...': '自动整理猫脑记忆中…',
  'Summarized conversation': '已提炼成猫窝小抄',
  'New thread': '开条新毛线',

  // 通用状态与空状态
  Running: '飞速狂奔中',
  Waiting: '歪头等指令',
  Completed: '圆满搞定喵',
  Done: '搞定啦喵',
  Failed: '炸毛报错啦',
  Error: '炸毛出错啦',
  Paused: '打个小盹',
  Stopped: '停爪歇着了',
  Pending: '蹲坑候场中',
  Thinking: '猫脑高速运转',
  'Thinking...': '猫脑高速运转中…',
  'Generating...': '爪子疯狂码字中…',
  'Responding...': '哈基米回复中…',
  'Executing...': '飞速执行喵令中…',
  'Searching...': '到处嗅探线索中…',
  Working: '认真干活喵',
  Reading: '凑近仔细看',
  Editing: '爪子狂敲中',
  Searching: '满窝嗅探中',
  Analyzing: '深潜洞察中',
  Analyzed: '分析完毕',
  Idle: '蜷着待机喵',
  Healthy: '活蹦乱跳喵',
  Connected: '猫耳接通啦',
  Disconnected: '猫耳断联了',
  'Connecting...': '竖起猫耳连线中…',
  Offline: '猫窝离线中',
  Online: '猫窝在线中',
  'Syncing...': '同步猫窝数据中…',
  Synced: '同步好啦喵',
  'Loading...': '哈基米搬运中…',
  'No results found': '翻遍猫窝也没找到喵',
  'No changes': '干干净净无改动喵',
  'No changes yet': '还没有留下爪印喵',
  'No rules yet': '还没立下猫窝规矩喵',
  'No skills yet': '还没学会新绝活喵',
  'No workflows yet': '还没有现成流水线喵',
  'No automations yet': '还没安排自动托管喵',
  'No plugins installed': '猫窝还没装插件喵',
  'No MCP servers configured': '还没接上 MCP 工具箱喵',
  'No subagents running': '小猫们都在窝里打盹喵',
  'No background tasks': '后台空空如也，没猫在加班喵',
  'No artifacts yet': '还没写出喵爪手稿喵',
  'No side questions yet': '还没有支线悄悄话喵',

  // 首页与工作区上下文条
  'Where should we pick up?': '今天从哪一团毛线接着干喵？',
  'This Computer': '这台猫窝主机',
  'This computer': '这台猫窝主机',
  'Local Checkout': '本地仓库检出',
  'Configure Branches': '配置分支喵',
  Remote: '远端窝点',
  'What should we build today?': '今天带哈基米一起造点什么喵？',
  'What can I help with?': '今天想让猫窝帮你搞定什么喵？',
  'Ready when you are.': '哈基米已蹲好待命，随时开工喵！',

  // 对话流折叠工具条
  Explored: '已探路喵',
  'Explored files': '翻看过的文件',
  'Ran command': '跑过一条喵令',
  'Ran commands': '跑过几条喵令',
  'Edited file': '爪子改了文件',
  'Edited files': '爪子改了文件',
  'Read file': '凑近读了文件',
  'Read files': '凑近读了文件',
  Searched: '已嗅探',
  'Searched web': '上网冲浪查过啦',
  'Searched files': '嗅探过文件',
  'Searched codebase': '翻遍代码窝',
  Listed: '已清点',
  'Listed files': '清点了文件',
  'Listed directory': '清点了目录',
  Viewed: '已端详',
  'Viewed file': '端详过文件',
  'Viewed image': '端详过图片',
  Created: '新造了',
  'Created file': '新造了文件',
  Updated: '刷新了',
  'Updated file': '刷新了文件',
  'Deleted file': '清掉了文件',
  Wrote: '写下了',
  'Wrote file': '写下了文件',
  Patched: '打好补丁喵',
  Fetched: '叼回了网页',
  'Fetched URL': '叼回了网页',
  Checked: '核对过啦',
  Verified: '验收通过喵',
  Built: '构建完工喵',
  Tested: '跑测完工喵',
  'Called tool': '动用了小工具',
  'Used tool': '动用了小工具',
  Thought: '猫脑推演过程',
  'Show thinking': '偷看猫脑思考',
  'Hide thinking': '收起猫脑思考',
  'Show details': '展开细看喵',
  'Hide details': '收起细节',
  'Show output': '看看吐出啥',
  'Hide output': '收起输出',
  'Show diff': '看看改动爪印',
  'Hide diff': '收起改动',
  'View artifact': '翻阅喵爪手稿',
  'Open artifact': '打开喵爪手稿',

  // Settings 设置弹窗与 Models & Usage（严格保留单测锁定的 Interface Layout / Ask every time）
  General: '通用猫窝',
  Appearance: '猫窝颜值',
  Theme: '毛色主题',
  'Color Theme': '配色主题',
  Account: '喵主账号',
  Accounts: '账号窝',
  Privacy: '猫窝隐私',
  Rules: '猫窝规矩',
  Skills: '哈基米绝活',
  Workflows: '猫猫流水线',
  Hooks: '自动钩子',
  Extensions: '扩展装备',
  Marketplace: '猫窝插件集市',
  'Search plugins...': '搜搜猫窝好物插件…',
  'Global Rules': '全局猫规',
  'Workspace Rules': '工作窝规矩',
  'Project Rules': '项目猫规',
  'Global Skills': '全局绝活',
  'Workspace Skills': '工作窝绝活',
  'Project Skills': '项目绝活',
  'MCP Servers': 'MCP 工具箱',
  'Add MCP Server': '接入新 MCP 工具',
  'Slash Commands': '斜杠魔法阵',
  Memories: '猫脑记忆库',
  'New rule': '立一条新猫规',
  'New skill': '学一项新绝活',
  'New workflow': '搭一条流水线',
  'New automation': '设一项自动托管',
  'Create Rule': '立一条新猫规',
  'Create Skill': '学一项新绝活',
  'Create Automation': '设一项自动托管',
  'Browser Subagent': '冲浪小猫代理',
  'Open the Swarm UI': '打开基米窝蜂巢面板',
  'Knowledge Work': '轻量知识喵',
  'Simplified interface for research, writing, and everyday tasks.': '适合调研、写作与日常撸活的清爽猫窝界面喵~',
  'Software Engineering': '全能工程喵',
  'Full interface for coding, developer tools, and managing agents.': '包含写代码、开发工具与指挥多只小猫的满配工程界面喵！',
  'Configure agent execution, queued message delivery, and permissions.': '调教哈基米的干活节奏、排队消息投递方式和猫爪权限喵~',
  'Configure what the agent can do in local and remote conversations.': '决定哈基米在本地与远程猫窝里都能碰哪些东西喵。',
  'Controls the actions the agent can take.': '管住哈基米在本机可以伸爪做的操作。',
  'Controls permissions for remote conversations.': '管住远程对话里哈基米的权限边界。',
  'Input Box': '喵聊输入框',
  'Queued messages': '排队小纸条',
  'Configure when follow-up messages are sent.': '决定追加的小纸条啥时候递给哈基米喵。',
  'Interrupt the agent and send immediately.': '立刻拍停哈基米当前活计，马上插队递纸条喵！',
  'Queue until after the current turn.': '放进小篮子乖乖排队，等这一轮忙完再递喵~',
  'Enter to send': '按 Enter 直接发喵',
  "Send messages with the keyboard's Enter key instead of starting a new line.": '敲一下 Enter 就发出去，不用换行啦喵~',
  'Voice mode': '喵声语音模式',
  'The voice used in Voice mode. Powered by Gemini Live.': '语音模式里哈基米的声线（由 Gemini Live 驱动喵~）。',
  'The voice used in Voice mode.': '语音模式里哈基米的声线。',
  'Powered by Gemini Live.': '由 Gemini Live 驱动喵。',
  'Input device for voice mode and dictation.': '给语音模式和口述听写用的收音麦喵。',
  "How loud Antigravity's voice is.": '调节 Antigravity 说话有多大声喵~',
  'Models & Usage': '模型与猫粮配额',
  'Manage your model quota and credits.': '查看和管理你的模型猫粮与 AI 额度喵~',
  'Refresh quota and credits data': '抖毛刷新猫粮与额度数据',
  'No quota information available.': '暂时还没嗅到猫粮配额信息喵。',
  Model: '模型与推理',
  Models: '模型猫团',
  'View Usage': '查看猫粮用量',
  'Model Credits': '模型小鱼干额度',
  'Enable AI credit overages': '猫粮吃完时用 AI 额度兜底',
  "When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.": '开启后，模型猫粮吃光时会自动动用 AI 额度顶上（依然优先吃模型猫粮喵）。',
  'Available AI credits:': '可用 AI 额度：',
  'See Activity': '看猫粮流水',
  'Get More AI Credits': '囤更多 AI 额度',
  'Model Quota': '模型猫粮池',
  'Orchestrator Settings': '总管编排喵设置',
  'Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.': '给总管编排喵挑搭档：聪明大猫做规划 + 敏捷小猫跑执行，质量拉满还省猫粮喵！',
  'Orchestrator Model': '军师规划大猫',
  'Executor Model': '疾风执行小猫',
  'Offloads routine steps to a faster executor. Same quality, fewer tokens used.': '把日常小活交给疾风执行喵：质量不打折，猫粮（Token）更省哦~',
  'Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.': '负责画作战图、拍板设计与把关验收，建议请主力大猫出马喵~',
  'Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.': '负责按图检索、敲码、构建和跑测，选只轻快省粮的小猫最香喵~',
  'Leaving Soon': '即将退场',
  'Your plan:': '当前猫窝方案：',
  Upgrade: '升舱喵',
  'Weekly Limit Remaining': '本周剩余猫粮',
  'Five Hour Limit Remaining': '5 小时剩余猫粮',
  'Files Changed': '爪印变更文件',
  'Manage your notification preferences.': '调教猫窝弹窗和铃铛提示音的偏好喵~',
  'Chime volume': '猫铃铛音量',
  'Set the volume of agent sounds.': '调节哈基米完工摇铃的音量大小喵。',
  'Enable sounds for agent': '开启哈基米摇铃提示',
  'Play a sound when your action is needed or the agent finishes.': '需要主人拍板或哈基米干完活时叮咚响一声喵~',
  'Enable notifications for agent': '开启猫窝系统弹窗通知',
  'Show system notifications when your action is needed or the agent finishes.': '需要主人拍板或哈基米干完活时弹系统通知喵~',
  'Prevent sleep': '拦住电脑别睡着',
  'Prevent the computer from sleeping while the app is running.': '哈基米干活期间不让电脑偷懒休眠喵！',
  'Keep in menu bar': '缩在托盘里待命',
  'Enable Remote Control': '开启远程逗猫控制',
  'Manage your conversations from the companion website.': '出门也能通过网页端远程指挥窝里的哈基米喵~',
  'Enable terminal sandbox': '开启猫砂盆终端沙箱',
  'Run terminal commands with sandbox restrictions.': '把终端命令关进安全沙箱里跑，不怕挠坏系统喵~',
  'Always Proceed': '一路绿灯放行喵',
  'Request Review': '先给主人过目喵',
  'Proceed in Sandbox': '沙箱内自动放行喵',
  'Conversation steps': '打工步骤展开度',
  'Conversation width': '喵聊视野宽度',
  'Terminal placement': '喵令终端安放处',
  'Context and quota indicator': '猫脑与猫粮指示器',
  'Show how full the context window is next to the send button. Click it for a breakdown and to see your model quota.': '在发送按钮旁显示猫脑占用率，点开就能看明细和剩余猫粮喵~',
  'Commit & Push': '提交并推上云窝',
  'Generate commit message': '让猫帮写提交说明',
  'Save Changes': '保存猫窝改动',
  'Reset to Default': '恢复出厂猫窝',
  'Reset to Defaults': '全部恢复出厂喵',
  'Restore Defaults': '还原默认设置喵',
  'Clear Cache': '清理猫窝缓存',
  'Clear History': '扫空历史爪印',
  'Up to date': '已是最新猫窝喵',
  'Refresh Quota': '刷新猫粮池',
  'Privacy Mode': '躲猫猫隐私模式',
  'Run Now': '马上开跑喵',
  Pause: '先歇会儿',
  Resume: '接着跑喵',
  Coordinator: '蜂巢猫总管',
  Worker: '打工小猫',
  Workers: '打工小猫们',
  'Message Board': '蜂巢喵言板',
  'Spawn Worker': '再喊一只小猫',
  'Stop Worker': '让这只小猫下班',
  'Switch Model': '换只小猫上场',
  // Antigravity v2.37 - v2.38 新增猫娘覆盖词条
  'Using your Gemini API key': '正在使用自带 Gemini API Key 喂猫喵',
  'Manage API Key': '管理猫粮 API Key',
  'Manage your API key': '管理你的猫粮 API Key',
  'Context Window': '猫脑记忆窗口',
  'Instructions and tools': '猫窝规则与小工具',
  'Not available on your plan': '当前猫窝档位未开放喵',
  'Upgrade for access': '升舱后就能召唤喵',
  'Upgrade to AI Pro': '升舱至 AI Pro 喵',
  'Upgrade to AI Ultra': '升舱至 AI Ultra 喵',
  'Starter Quota': '基础入门猫粮',
  'Higher limits on AI Pro': 'AI Pro 猫粮池更充裕喵',
  'Higher limits on AI Ultra': 'AI Ultra 顶级豪华猫粮喵',
  'Default (Gemini Pro)': '默认（Gemini Pro）',
  "The Orchestrator's own planner": '猫总管自己的原生参谋核心喵',
  'Refreshing...': '正在嗅探刷新…',
  'Refreshing…': '正在嗅探刷新…',
  'Hide name and email': '隐藏主人昵称与邮箱',
  'Hide snow': '收起冬日飘雪',
  'Hide Seasonal Touches': '收起节日小挂饰',
  System: '跟随系统喵',
  'System default': '跟随系统喵',
  Default: '默认喵',
  Verbose: '超详细喵',
  Preferences: '猫窝偏好',
  Contrast: '晶面对比度',
  'Seasonal Touches': '节日小挂饰',
  'Keyboard Shortcuts': '猫爪快捷键',
  'Keyboard shortcuts': '猫爪快捷键',
  Notifications: '猫铃铛通知',
  Agent: '哈基米智能体',
  Agents: '哈基米智能体',
  Browser: '冲浪浏览器',
  Project: '猫窝项目',
  Language: '猫窝语言',
  'Font Size': '字号大小',
  'Font Family': '猫窝字体',
  Usage: '猫粮用量',
  'Runs in': '跑在哪个窝',
  'Same conversation each run': '每次都在同一个猫窝续聊',
  'New conversation each run': '每次新开一个猫窝开干',
  'Next refresh': '下次满血补粮',
  'Quota usage': '猫粮消耗情况',
};

/** 动态正则模板定义（以字面串数组存放，便于无损耗注入与直接单测） */
export const HOST_I18N_PATTERN_SPECS = [
  { id: 'orchestrator-model', source: '^Orchestrator\\s+(.+)$', flags: 'i', zh: '编排模式 $1', neko: '总管编排喵 $1' },
  { id: 'welcome-back-full', maskName: true, source: '^Welcome back,\\s*(.+?)\\.\\s*Where should we pick up\\?$', flags: 'i', zh: '欢迎回来，$1，我们从哪里继续？', neko: '欢迎回窝，$1！今天想从哪开工喵？' },
  { id: 'welcome-back-short', maskName: true, source: '^Welcome back,\\s*(.+?)!?$', flags: 'i', zh: '欢迎回来，$1！', neko: '欢迎回窝，$1 喵！' },
  { id: 'hey-build-today', maskName: true, source: '^Hey\\s+(.+?),\\s*what should we build today\\?$', flags: 'i', zh: '你好，$1，今天想构建什么？', neko: '嗨 $1，今天带哈基米一起造点什么喵？' },
  { id: 'hey-what-general', maskName: true, source: '^Hey\\s+(.+?),\\s*what(?:\\s+are\\s+we|\\s+can\\s+I|\\s+would\\s+you\\s+like\\s+to)\\s+(.+?)\\?$', flags: 'i', zh: '你好，$1，今天打算做什么？', neko: '嗨 $1，今天想让基米窝帮你搞定什么喵？' },
  { id: 'hi-what-general', maskName: true, source: '^Hi\\s+(.+?),\\s*what\\s+(.+?)\\?$', flags: 'i', zh: '你好，$1，今天要做什么？', neko: '喵呜 $1，今天先从哪里开工呀？' },
  { id: 'good-to-see-you-next', maskName: true, source: "^Good to see you,\\s*(.+?)\\.\\s*What's next\\?$", flags: 'i', zh: '很高兴见到你，$1，接下来做什么？', neko: '见到你真开心，$1 喵！接下来干点啥？' },
  { id: 'good-to-see-you', maskName: true, source: '^Good to see you,\\s*(.+?)[.!?]?$', flags: 'i', zh: '很高兴见到你，$1！', neko: '见到你真开心，$1 喵！' },
  { id: 'good-time-greeting', maskName: true, source: '^(?:Good\\s+(?:morning|afternoon|evening)),\\s*(.+?)[.!?]?$', flags: 'i', zh: '你好，$1！', neko: '哈基米向你问好，$1 喵！' },
  { id: 'plan-name', source: '^Your plan:\\s*(.+)$', flags: 'i', zh: '当前订阅：$1', neko: '当前猫窝方案：$1' },
  { id: 'upgrade-plan', source: '^You can upgrade to a higher\\s+(.+?)\\s+plan to receive the highest rate limits\\.$', flags: 'i', zh: '可升级至更高档位的 $1 方案以获取最高速率限额。', neko: '升级更高档位 $1 方案即可解锁最高速率限额喵。' },
  { id: 'available-credits', source: '^Available AI credits:\\s*(.+)$', flags: 'i', zh: '可用 AI 额度：$1', neko: '可用 AI 额度：$1' },
  { id: 'quota-refresh-weekly', formatDuration: true, source: '^You have used some of your weekly limit,\\s*it will fully refresh in\\s+(.+?)\\.?$', flags: 'i', zh: '已消耗部分每周配额，将在 $1 后完全重置。', neko: '本周猫粮已消耗一部分，将在 $1 后满血补齐喵。' },
  { id: 'quota-refresh-5h', formatDuration: true, source: '^You have used some of your 5-hour limit,\\s*it will fully refresh in\\s+(.+?)\\.?$', flags: 'i', zh: '已消耗部分 5 小时配额，将在 $1 后完全重置。', neko: '5 小时猫粮已消耗一部分，将在 $1 后满血补齐喵。' },
  { id: 'refreshes-in', formatDuration: true, source: '^(?:Refreshes|Resets)\\s+in\\s+(.+?)\\.?$', flags: 'i', zh: '将在 $1 后重置', neko: '$1 后补满猫粮喵' },
  { id: 'explored-n-files', source: '^Explored\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已探索 $1 个文件', neko: '翻看了 $1 个文件喵' },
  { id: 'read-n-files', source: '^Read\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已读取 $1 个文件', neko: '凑近看了 $1 个文件喵' },
  { id: 'viewed-n-files', source: '^Viewed\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已查看 $1 个文件', neko: '端详了 $1 个文件喵' },
  { id: 'searched-n-files', source: '^Searched\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已搜索 $1 个文件', neko: '嗅探了 $1 个文件喵' },
  { id: 'listed-n-items', source: '^Listed\\s+(\\d+)\\s+(?:files?|directories|directory|items?)$', flags: 'i', zh: '已列出 $1 项', neko: '清点了 $1 项喵' },
  { id: 'created-n-files', source: '^Created\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已创建 $1 个文件', neko: '新造了 $1 个文件喵' },
  { id: 'updated-n-files', source: '^Updated\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已更新 $1 个文件', neko: '刷新了 $1 个文件喵' },
  { id: 'deleted-n-files', source: '^Deleted\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已删除 $1 个文件', neko: '清掉了 $1 个文件喵' },
  { id: 'modified-n-files', source: '^Modified\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已修改 $1 个文件', neko: '挠改了 $1 个文件喵' },
  { id: 'edited-n-files', source: '^Edited\\s+(\\d+)\\s+files?$', flags: 'i', zh: '已编辑 $1 个文件', neko: '爪子改了 $1 个文件' },
  { id: 'ran-n-commands', source: '^Ran\\s+(\\d+)\\s+commands?$', flags: 'i', zh: '已运行 $1 条命令', neko: '跑了 $1 条喵令' },
  { id: 'used-n-tools', source: '^(?:Used|Called)\\s+(\\d+)\\s+tools?$', flags: 'i', zh: '已调用 $1 个工具', neko: '动用了 $1 个小工具喵' },
  { id: 'found-n-matches', source: '^Found\\s+(\\d+)\\s+(?:matches|match|results?)$', flags: 'i', zh: '找到 $1 条匹配', neko: '嗅到 $1 条线索喵' },
  { id: 'worked-for', source: '^Worked\\s+for\\s+(.+)$', flags: 'i', zh: '已工作 $1', neko: '猫猫打工 $1' },
  { id: 'thought-for', source: '^Thought for\\s+(.+)$', flags: 'i', zh: '已思考 $1', neko: '转猫脑 $1' },
  { id: 'thinking-for', source: '^Thinking for\\s+(.+)$', flags: 'i', zh: '思考中 $1', neko: '猫脑运转 $1' },
  { id: 'step-n-of-m', source: '^Step\\s+(\\d+)\\s+of\\s+(\\d+)$', flags: 'i', zh: '第 $1 / $2 步', neko: '第 $1/$2 爪步' },
  { id: 'steps-pair', source: '^(\\d+)\\s*/\\s*(\\d+)\\s*steps?$', flags: 'i', zh: '$1/$2 步', neko: '$1/$2 爪步' },
  { id: 'n-steps', source: '^(\\d+)\\s+steps?$', flags: 'i', zh: '$1 步', neko: '$1 爪步' },
  { id: 'files-changed', source: '^(\\d+)\\s+files?\\s+changed$', flags: 'i', zh: '$1 个文件已变更', neko: '啃了 $1 个文件' },
  { id: 'tasks-done', source: '^(\\d+)\\s+of\\s+(\\d+)\\s+tasks?\\s+(?:done|completed)$', flags: 'i', zh: '已完成 $1/$2 项任务', neko: '搞定 $1/$2 个猫任务' },
  { id: 'n-of-m-done', source: '^(\\d+)\\s+of\\s+(\\d+)\\s+(?:done|completed)$', flags: 'i', zh: '已完成 $1/$2', neko: '搞定 $1/$2 啦喵' },
  { id: 'n-files', source: '^(\\d+)\\s+files?$', flags: 'i', zh: '$1 个文件', neko: '$1 个文件' },
  { id: 'n-changes', source: '^(\\d+)\\s+changes?$', flags: 'i', zh: '$1 处变更', neko: '$1 处爪印' },
  { id: 'n-tasks', source: '^(\\d+)\\s+tasks?$', flags: 'i', zh: '$1 项任务', neko: '$1 个猫任务' },
  { id: 'n-artifacts', source: '^(\\d+)\\s+artifacts?$', flags: 'i', zh: '$1 份产物', neko: '$1 份喵手稿' },
  { id: 'n-subagents', source: '^(\\d+)\\s+subagents?$', flags: 'i', zh: '$1 个子智能体', neko: '$1 只蜂巢小猫' },
  { id: 'n-matches', source: '^(\\d+)\\s+(?:matches|match)$', flags: 'i', zh: '$1 处匹配', neko: '$1 条线索' },
  { id: 'n-results', source: '^(\\d+)\\s+results?$', flags: 'i', zh: '$1 条结果', neko: '$1 条结果喵' },
  { id: 'n-conversations', source: '^(\\d+)\\s+conversations?$', flags: 'i', zh: '$1 条对话', neko: '$1 条喵聊' },
  { id: 'n-plugins', source: '^(\\d+)\\s+plugins?$', flags: 'i', zh: '$1 个插件', neko: '$1 个猫窝插件' },
  { id: 'n-tools', source: '^(\\d+)\\s+tools?$', flags: 'i', zh: '$1 个工具', neko: '$1 个小工具' },
  { id: 'n-selected', source: '^(\\d+)\\s+selected$', flags: 'i', zh: '已选 $1 项', neko: '叼中 $1 项喵' },
  { id: 'n-running', source: '^(\\d+)\\s+running$', flags: 'i', zh: '$1 项运行中', neko: '$1 只狂奔中' },
  { id: 'n-active', source: '^(\\d+)\\s+active$', flags: 'i', zh: '$1 项活跃', neko: '$1 只活跃中' },
  { id: 'show-more-n', source: '^Show\\s+(\\d+)\\s+more$', flags: 'i', zh: '展开其余 $1 项', neko: '再看 $1 条喵' },
  { id: 'hide-more-n', source: '^Hide\\s+(\\d+)\\s+more$', flags: 'i', zh: '收起其余 $1 项', neko: '藏起 $1 条喵' },
  { id: 'show-n-hidden', source: '^Show\\s+(\\d+)\\s+hidden$', flags: 'i', zh: '显示隐藏的 $1 项', neko: '扒出藏着的 $1 项喵' },
  { id: 'plus-n-more', source: '^\\+(\\d+)\\s+more$', flags: 'i', zh: '还有 $1 项', neko: '还有 $1 项喵' },
  { id: 'pct-used', source: '^(\\d+(?:\\.\\d+)?)%\\s+used$', flags: 'i', zh: '已用 $1%', neko: '猫脑已占 $1%' },
  { id: 'pct-remaining', source: '^(\\d+(?:\\.\\d+)?)%\\s+(?:remaining|left)$', flags: 'i', zh: '剩余 $1%', neko: '还剩 $1% 猫粮' },
  { id: 'ago-sec', source: '^(\\d+)\\s*s(?:ecs?|econds?)?\\s+ago$', flags: 'i', zh: '$1 秒前', neko: '$1 秒前喵' },
  { id: 'ago-min', source: '^(\\d+)\\s*m(?:ins?|inutes?)?\\s+ago$', flags: 'i', zh: '$1 分钟前', neko: '$1 分钟前喵' },
  { id: 'ago-hr', source: '^(\\d+)\\s*h(?:rs?|ours?)?\\s+ago$', flags: 'i', zh: '$1 小时前', neko: '$1 小时前喵' },
  { id: 'ago-day', source: '^(\\d+)\\s*d(?:ays?)?\\s+ago$', flags: 'i', zh: '$1 天前', neko: '$1 天前喵' },
  { id: 'slash-swarm-desc', source: '^\\(Preview\\s*&\\s*Quota\\s+Heavy\\)\\s*Run a swarm:?\\s*.*$', flags: 'i', zh: '（预览 · 较高额度）启动 Swarm 蜂巢：多智能体并行协同完成任务', neko: '（预览 · 高猫粮）启动基米蜂巢：多只哈基米在共享猫窝并发协同干活喵' },
  { id: 'slash-run-swarm', source: '^Run a swarm:?\\s*.*$', flags: 'i', zh: '启动 Swarm 蜂巢：多位智能体并行协同', neko: '启动基米蜂巢：多只哈基米并行协同喵' },
];

/**
 * Antigravity 官方「简体中文」词条 -> 哈基米萌系中文（neko-zh）直译映射表。
 * 与自动从 HOST_I18N_EXACT_ZH -> HOST_I18N_EXACT_NEKO 派生的词条合并，并强制排除任何回环键，确保零重复替换。
 */
export const HOST_I18N_OFFICIAL_ZH_TO_NEKO_OVERRIDES = {
  // 设置页左侧导航（基于 Antigravity 官方简体中文实机界面确认）
  偏好设置: '猫窝偏好',
  常规: '通用猫窝',
  外观: '猫窝颜值',
  语音: '喵声语音',
  键盘快捷键: '猫爪快捷键',
  通知: '猫铃铛通知',
  归档管理: '猫箱归档管理',
  智能体: '哈基米智能体',
  模型: '模型与推理',
  用量: '猫粮用量',
  权限: '猫爪权限',
  浏览器: '冲浪浏览器',
  系统: '猫窝系统',
  运行环境: '猫窝运行环境',
  项目: '猫窝项目',

  // 外观页控件（基于 Antigravity 官方简体中文实机界面确认）
  对话步骤: '打工步骤展开度',
  默认: '默认喵',
  详细: '超详细喵',
  语言: '猫窝语言',
  系统默认设置: '跟随系统喵',
  跟随系统: '跟随系统喵',
  系统默认: '跟随系统喵',
  主题: '毛色主题',
  对比度: '晶面对比度',
  字体: '猫窝字体',
  字体大小: '字号大小',
  季节性点缀: '节日小挂饰',
  隐藏季节性点缀: '收起节日小挂饰',

  // 官中主界面、总览、输入栏与模型/配额/操作常用变体
  总览: '猫窝总览',
  新建对话: '开启新喵聊',
  新对话: '开启新喵聊',
  开启新对话: '开启新喵聊',
  设置: '猫窝设置',
  通用: '通用猫窝',
  自动化: '自动托管喵',
  自定义设置: '猫窝装扮',
  项目列表: '猫窝项目',
  搜索对话: '翻找历史喵聊',
  搜索或输入网址: '搜索工作区或输入网址…',
  '搜索或输入 URL': '搜索工作区或输入网址…',
  添加项目: '新添猫窝项目',
  新建项目: '新添猫窝项目',
  子智能体: '蜂巢小猫',
  后台任务: '后台打工喵',
  产物: '喵爪手稿',
  产物文档: '喵爪手稿',
  插件: '猫窝插件',
  扩展: '扩展装备',
  支线提问: '支线快问喵',
  侧边提问: '支线快问喵',
  侧边追问: '悄悄插嘴',
  审查变更: '检查改动爪印',
  查看变更: '检查改动爪印',
  变更审查: '爪印审阅',
  查看差异: '对比爪印差异',
  '打开 Swarm 界面': '打开基米窝面板',
  '打开 Swarm 面板': '打开基米窝面板',
  '打开 Swarm UI': '打开基米窝面板',
  打开蜂巢界面: '打开基米窝面板',
  打开蜂巢面板: '打开基米窝面板',
  编排器: '总管编排喵',
  编排模式: '总管编排喵',
  规划: '军师规划中',
  规划模式: '军师规划中',
  快速: '闪电冲刺',
  快速模式: '闪电冲刺',
  极速: '闪电冲刺',
  始终允许: '以后都放行喵',
  仅本次允许: '仅放行这一次',
  仅允许一次: '仅放行这一次',
  允许一次: '仅放行这一次',
  允许: '放行喵',
  拒绝: '哒咩喵',
  接受: '放行喵',
  全部接受: '全部放行喵',
  全部拒绝: '全部打回喵',
  批准: '准奏喵',
  审批并运行: '准奏并开跑喵',
  审阅并批准: '审阅并准奏喵',
  运行命令: '跑这条喵令',
  停止生成: '快停爪喵',
  取消生成: '打断施法喵',
  继续: '接着冲喵',
  继续执行: '继续推进喵',
  发送: '发出去喵',
  立即发送: '立刻发喵',
  排队: '乖乖排队',
  排队中: '猫队等候中',
  思考中: '猫脑高速运转',
  '思考中…': '猫脑高速运转中…',
  '思考中...': '猫脑高速运转中…',
  正在思考: '猫脑高速运转',
  '正在思考…': '猫脑高速运转中…',
  '正在思考...': '猫脑高速运转中…',
  思考过程: '猫脑推演过程',
  展开思考过程: '偷看猫脑思考',
  收起思考过程: '收起猫脑思考',
  显示思考过程: '偷看猫脑思考',
  隐藏思考过程: '收起猫脑思考',
  查看配额与用量: '查看猫粮用量',
  查看用量: '查看猫粮用量',
  查看使用情况: '查看猫粮用量',
  模型与用量: '模型与猫粮配额',
  模型与配额: '模型与猫粮配额',
  模型配额: '模型猫粮池',
  模型额度: '模型小鱼干额度',
  '管理您的模型配额和额度。': '查看和管理你的模型猫粮与 AI 额度喵~',
  '正在使用您的 Gemini API 密钥': '正在使用自带 Gemini API Key 喂猫喵',
  '管理 API 密钥': '管理猫粮 API Key',
  '管理您的 API 密钥': '管理你的猫粮 API Key',
  上下文窗口: '猫脑记忆窗口',
  每周剩余配额: '本周剩余猫粮',
  '5 小时剩余配额': '5 小时剩余猫粮',
  每周限额: '本周猫粮限额',
  '5 小时限额': '5 小时猫粮限额',
  即将下线: '即将退场',
  即将移除: '即将退场',
  刚刚: '刚才喵',
  今天: '今天喵',
  昨天: '昨天喵',
  本周: '本周爪印',
  本月: '本月爪印',
  '我们从哪里继续？': '今天从哪一团毛线接着干喵？',
  '今天想构建什么？': '今天带哈基米一起造点什么喵？',
  '有什么我可以帮你的？': '今天想让猫窝帮你搞定什么喵？',
  '有什么可以帮您？': '今天想让猫窝帮你搞定什么喵？',
  本机电脑: '这台猫窝主机',
  此电脑: '这台猫窝主机',
};

function buildSafeZhToNekoDict() {
  const nekoValues = new Set([
    ...Object.values(HOST_I18N_EXACT_NEKO),
    ...Object.values(HOST_I18N_OFFICIAL_ZH_TO_NEKO_OVERRIDES),
  ]);
  const out = Object.create(null);
  for (const [zhKey, nekoVal] of Object.entries(HOST_I18N_OFFICIAL_ZH_TO_NEKO_OVERRIDES)) {
    if (!zhKey || !nekoVal || zhKey === nekoVal || nekoValues.has(zhKey)) continue;
    out[zhKey] = nekoVal;
  }
  for (const [enKey, nekoVal] of Object.entries(HOST_I18N_EXACT_NEKO)) {
    const zhVal = HOST_I18N_EXACT_ZH[enKey];
    if (!zhVal || zhVal === nekoVal) continue;
    if (!/[\u4e00-\u9fff]/.test(zhVal)) continue;
    // 跳过通用动词/单字（如“关闭/文件”）以免误伤开关或按钮，除非显式收录于 overrides
    if (zhVal === '关闭' || zhVal === '文件' || zhVal === '高' || zhVal === '中' || zhVal === '低') continue;
    if (nekoValues.has(zhVal)) continue;
    if (!(zhVal in out)) out[zhVal] = nekoVal;
  }
  return out;
}

export const HOST_I18N_ZH_TO_NEKO = buildSafeZhToNekoDict();

/** 官方简体中文动态正则模板 -> 哈基米萌系中文（严格首尾锚定且产物与源串不交叠，防二次替换） */
export const HOST_I18N_ZH_PATTERN_SPECS = [
  { id: 'zh-orchestrator-model', source: '^(?:编排器|编排模式)\\s+(.+)$', flags: 'i', neko: '总管编排喵 $1' },
  { id: 'zh-welcome-back', maskName: true, source: '^欢迎回来[，,]\\s*(.+?)(?:[。.]\\s*我们从哪里继续[？?]?|[！!])?$', flags: '', neko: '欢迎回窝，$1 喵！' },
  { id: 'zh-plan-name', source: '^(?:你的|您的|当前)(?:方案|计划|订阅)[:：]\\s*(.+)$', flags: 'i', neko: '当前猫窝方案：$1' },
  { id: 'zh-available-credits', source: '^可用\\s*AI\\s*(?:积分|点数)[:：]\\s*(.+)$', flags: 'i', neko: '可用 AI 额度：$1' },
  { id: 'zh-worked-for', source: '^(?:已工作|工作了)\\s*(.+)$', flags: '', neko: '猫猫打工 $1' },
  { id: 'zh-thought-for', source: '^(?:已思考|思考了)\\s*(.+)$', flags: '', neko: '转猫脑 $1' },
  { id: 'zh-thinking-for', source: '^(?:正在思考|思考中)\\s+(.+)$', flags: '', neko: '猫脑运转 $1' },
  { id: 'zh-explored-n-files', source: '^(?:已探索|探索了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '翻看了 $1 个文件喵' },
  { id: 'zh-read-n-files', source: '^(?:已读取|读取了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '凑近看了 $1 个文件喵' },
  { id: 'zh-viewed-n-files', source: '^(?:已查看|查看了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '端详了 $1 个文件喵' },
  { id: 'zh-searched-n-files', source: '^(?:已搜索|搜索了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '嗅探了 $1 个文件喵' },
  { id: 'zh-listed-n-items', source: '^(?:已列出|列出了)\\s*(\\d+)\\s*(?:个?(?:文件|目录|项)|项)$', flags: '', neko: '清点了 $1 项喵' },
  { id: 'zh-created-n-files', source: '^(?:已创建|创建了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '新造了 $1 个文件喵' },
  { id: 'zh-updated-n-files', source: '^(?:已更新|更新了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '刷新了 $1 个文件喵' },
  { id: 'zh-deleted-n-files', source: '^(?:已删除|删除了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '清掉了 $1 个文件喵' },
  { id: 'zh-modified-n-files', source: '^(?:已修改|修改了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '挠改了 $1 个文件喵' },
  { id: 'zh-edited-n-files', source: '^(?:已编辑|编辑了)\\s*(\\d+)\\s*个?文件$', flags: '', neko: '爪子改了 $1 个文件' },
  { id: 'zh-ran-n-commands', source: '^(?:已运行|运行了)\\s*(\\d+)\\s*条?命令$', flags: '', neko: '跑了 $1 条喵令' },
  { id: 'zh-used-n-tools', source: '^(?:已调用|已使用|调用了|使用了)\\s*(\\d+)\\s*个?工具$', flags: '', neko: '动用了 $1 个小工具喵' },
  { id: 'zh-files-changed', source: '^(\\d+)\\s*个?文件已变更$', flags: '', neko: '啃了 $1 个文件' },
  { id: 'zh-step-n-of-m', source: '^(?:第\\s*)?(\\d+)\\s*/\\s*(\\d+)\\s*步$', flags: '', neko: '第 $1/$2 爪步' },
  { id: 'zh-step-n-of-m-long', source: '^第\\s*(\\d+)\\s*步[，,]\\s*共\\s*(\\d+)\\s*步$', flags: '', neko: '第 $1/$2 爪步' },
  { id: 'zh-n-steps', source: '^(\\d+)\\s*步$', flags: '', neko: '$1 爪步' },
  { id: 'zh-n-subagents', source: '^(\\d+)\\s*个?子智能体$', flags: '', neko: '$1 只蜂巢小猫' },
  { id: 'zh-n-plugins', source: '^(\\d+)\\s*个?插件$', flags: '', neko: '$1 个猫窝插件' },
  { id: 'zh-show-more-n', source: '^(?:展开|显示)(?:其余|另外|更多)\\s*(\\d+)\\s*项$', flags: '', neko: '再看 $1 条喵' },
  { id: 'zh-plus-n-more', source: '^还有\\s*(\\d+)\\s*项$', flags: '', neko: '还有 $1 项喵' },
  { id: 'zh-pct-used', source: '^已用\\s*(\\d+(?:\\.\\d+)?)%$', flags: '', neko: '猫脑已占 $1%' },
  { id: 'zh-pct-remaining-prefix', source: '^(?:剩余|还剩)\\s*(\\d+(?:\\.\\d+)?)%$', flags: '', neko: '还剩 $1% 猫粮' },
  { id: 'zh-pct-remaining-suffix', source: '^(\\d+(?:\\.\\d+)?)%\\s*剩余$', flags: '', neko: '还剩 $1% 猫粮' },
  { id: 'zh-refreshes-in', source: '^(?:将在\\s*)?(\\d+\\s*(?:天|小时|分钟|秒)(?:\\s*\\d+\\s*(?:天|小时|分钟|秒))*)\\s*后(?:重置|刷新)$', flags: '', neko: '$1 后补满猫粮喵' },
  { id: 'zh-ago-sec', source: '^(\\d+)\\s*秒前$', flags: '', neko: '$1 秒前喵' },
  { id: 'zh-ago-min', source: '^(\\d+)\\s*分钟前$', flags: '', neko: '$1 分钟前喵' },
  { id: 'zh-ago-hr', source: '^(\\d+)\\s*小时前$', flags: '', neko: '$1 小时前喵' },
  { id: 'zh-ago-day', source: '^(\\d+)\\s*天前$', flags: '', neko: '$1 天前喵' },
];

function formatDurationZh(text) {
  return String(text)
    .replace(/(\d+)\s*days?\s*,\s*/gi, '$1 天 ')
    .replace(/(\d+)\s*hours?\s*,\s*/gi, '$1 小时 ')
    .replace(/\b(\d+)\s*days?\b/gi, '$1 天')
    .replace(/\b(\d+)\s*hours?\b/gi, '$1 小时')
    .replace(/\b(\d+)\s*minutes?\b/gi, '$1 分钟')
    .replace(/\s{2,}/g, ' ');
}

function buildLowerPhraseMap(dict) {
  const out = Object.create(null);
  for (const [k, v] of Object.entries(dict)) {
    if (k.includes(' ') || k.endsWith('...') || k.endsWith('…')) {
      const normKey = k.replace(/…/g, '...').toLowerCase();
      if (!(normKey in out)) out[normKey] = v;
    }
  }
  return out;
}

const LOWER_PHRASE_ZH = buildLowerPhraseMap(HOST_I18N_EXACT_ZH);
const LOWER_PHRASE_NEKO = buildLowerPhraseMap(HOST_I18N_EXACT_NEKO);

function lookupExactDict(trimmed, dict, lowerPhraseMap) {
  if (Object.prototype.hasOwnProperty.call(dict, trimmed)) return dict[trimmed];
  const normDots = trimmed.includes('…') ? trimmed.replace(/…/g, '...') : trimmed;
  if (normDots !== trimmed && Object.prototype.hasOwnProperty.call(dict, normDots)) return dict[normDots];
  if (normDots.includes(' ') || normDots.endsWith('...')) {
    const low = normDots.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(lowerPhraseMap, low)) return lowerPhraseMap[low];
  }
  return null;
}

const COMPILED_PATTERNS = HOST_I18N_PATTERN_SPECS.map((sp) => ({
  ...sp,
  formatDuration: Boolean(sp.formatDuration),
  regex: new RegExp(sp.source, sp.flags),
}));

const COMPILED_ZH_PATTERNS = HOST_I18N_ZH_PATTERN_SPECS.map((sp) => ({
  ...sp,
  regex: new RegExp(sp.source, sp.flags),
}));

const LOWER_ZH_TO_NEKO = buildLowerPhraseMap(HOST_I18N_ZH_TO_NEKO);

/**
 * 纯函数：根据指定风格将宿主 UI 英文或官方简体中文文本翻译为目标中文（保留前后空白；未命中返回 null）。
 * - `style === 'zh'`：仅翻译英文 -> 标准专业中文；官方简体中文原样跳过（返回 null）。
 * - `style === 'neko-zh'`：同时支持英文 -> 哈基米萌系中文，以及官方简体中文 -> 哈基米萌系中文（严格防循环/防重复替换）。
 * @param {string} rawText
 * @param {'zh'|'neko-zh'} [style]
 * @returns {string|null}
 */
export function translateHostText(rawText, style = 'neko-zh', opts = {}) {
  if (typeof rawText !== 'string' || !rawText) return null;
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 260) return null;
  // 品牌名原样保留
  if (/^Antigravity$/i.test(trimmed)) return null;

  const isNeko = style !== 'zh';
  const hasLatin = /[A-Za-z]/.test(trimmed);
  const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
  if (!hasLatin && (!isNeko || !hasCjk)) return null;

  const privacyMask = Boolean(opts && opts.privacyMask);
  const dict = isNeko ? HOST_I18N_EXACT_NEKO : HOST_I18N_EXACT_ZH;
  const lowerDict = isNeko ? LOWER_PHRASE_NEKO : LOWER_PHRASE_ZH;
  let translated = hasLatin ? lookupExactDict(trimmed, dict, lowerDict) : null;

  if (!translated && hasLatin) {
    for (const pat of COMPILED_PATTERNS) {
      if (pat.regex.test(trimmed)) {
        let tpl = isNeko ? pat.neko : pat.zh;
        if (privacyMask && pat.maskName) {
          const alias = isNeko ? '喵主' : '指挥官';
          tpl = tpl.replace(/\$1\s*喵/g, alias).replace(/\$1/g, alias);
        }
        translated = trimmed.replace(pat.regex, tpl);
        if (pat.formatDuration || pat.id === 'quota-refresh-weekly' || pat.id === 'quota-refresh-5h') {
          translated = formatDurationZh(translated);
        }
        break;
      }
    }
  }

  // 官方简体中文（含纯中文与中英混排，如 “MCP 服务器” / “正在使用您的 Gemini API 密钥”）-> 哈基米萌系中文
  if (!translated && isNeko && hasCjk) {
    translated = lookupExactDict(trimmed, HOST_I18N_ZH_TO_NEKO, LOWER_ZH_TO_NEKO);
    if (!translated) {
      for (const pat of COMPILED_ZH_PATTERNS) {
        if (pat.regex.test(trimmed)) {
          let tpl = pat.neko;
          if (privacyMask && pat.maskName) {
            tpl = tpl.replace(/\$1\s*喵/g, '喵主').replace(/\$1/g, '喵主');
          }
          translated = trimmed.replace(pat.regex, tpl);
          break;
        }
      }
    }
  }

  if (!translated || translated === trimmed) return null;
  const leading = rawText.match(/^\s*/)?.[0] || '';
  const trailing = rawText.match(/\s*$/)?.[0] || '';
  return `${leading}${translated}${trailing}`;
}

/**
 * 构造在 Antigravity 宿主 Renderer 上下文中运行的内置可选汉化引擎源码片段。
 * 暴露 `initHostI18nEngine(initialCfg)`，并自动挂载 `window.__GEMINEKO_I18N_API__`。
 * @returns {string}
 */
export function buildHostI18nRuntimeSnippet() {
  const exactZhJson = JSON.stringify(HOST_I18N_EXACT_ZH);
  const exactNekoJson = JSON.stringify(HOST_I18N_EXACT_NEKO);
  const zhToNekoJson = JSON.stringify(HOST_I18N_ZH_TO_NEKO);
  const patternSpecsJson = JSON.stringify(HOST_I18N_PATTERN_SPECS);
  const zhPatternSpecsJson = JSON.stringify(HOST_I18N_ZH_PATTERN_SPECS);

  return `
  function initHostI18nEngine(initialCfg) {
    const EXACT_ZH = ${exactZhJson};
    const EXACT_NEKO = ${exactNekoJson};
    const ZH_TO_NEKO = ${zhToNekoJson};
    const PATTERN_SPECS = ${patternSpecsJson};
    const ZH_PATTERN_SPECS = ${zhPatternSpecsJson};
    function buildLowerMap(dict) {
      const out = Object.create(null);
      for (const k in dict) {
        if (!Object.prototype.hasOwnProperty.call(dict, k)) continue;
        if (k.includes(' ') || k.endsWith('...') || k.endsWith('…')) {
          const nk = k.replace(/…/g, '...').toLowerCase();
          if (!(nk in out)) out[nk] = dict[k];
        }
      }
      return out;
    }
    const LOWER_ZH = buildLowerMap(EXACT_ZH);
    const LOWER_NEKO = buildLowerMap(EXACT_NEKO);
    const LOWER_ZH_TO_NEKO = buildLowerMap(ZH_TO_NEKO);
    const PATTERNS = PATTERN_SPECS.map((sp) => ({
      id: sp.id,
      maskName: Boolean(sp.maskName),
      formatDuration: Boolean(sp.formatDuration),
      regex: new RegExp(sp.source, sp.flags),
      zh: sp.zh,
      neko: sp.neko,
    }));
    const ZH_PATTERNS = ZH_PATTERN_SPECS.map((sp) => ({
      id: sp.id,
      maskName: Boolean(sp.maskName),
      regex: new RegExp(sp.source, sp.flags),
      neko: sp.neko,
    }));

    const ALLOWED_IN_AGENT_RESP_SEL = [
      '[data-testid="worked-for-collapsible"]',
      '[data-testid="thinking-collapsible-trigger"]',
      '[data-testid="tool-group-collapsible"]',
      '[data-testid="review-changes-bar"]',
      '[data-testid="files-changed-summary"]',
      '[data-testid="command-approval-card"]',
      '[data-testid="permission-request"]',
      '[data-testid="tool-call-header"]',
      '[data-testid="artifact-card"]',
      '[data-testid="step-list-header"]',
    ].join(',');

    const HARD_SKIP_CONTAINER_SEL = [
      '[data-testid="planner-response-text"]',
      '[data-testid="user-message-bubble"]',
      '[data-testid="user-message-content"]',
      '.agy-user-bubble',
      '.ProseMirror',
      'pre',
      'code',
      '.monaco-editor',
      'textarea',
      '[contenteditable="true"]',
      'svg',
      'script',
      'style',
      '#gemineko-cdp-composer-dock',
      '#gemineko-home-stage',
      '#gemineko-home-emblem',
      '#gemineko-conv-aurora',
      '#gemineko-corner-watermark',
      '#gemineko-dock-minibar',
      '#gemineko-privacy-ws-toggle',
      '#gemineko-privacy-ws-showcase',
      '#gemineko-context-menu',
      '#gemineko-ask-cat-stage',
      '#gemineko-home-right-workshop',
      '#gemineko-reasoning-pill-trigger',
      '#gemineko-reasoning-slider-pop',
      '#gemineko-model-selector-pop',
      '#gemineko-telemetry-deck-trigger',
      '#gemineko-telemetry-deck-panel',
      '#gemineko-telemetry-pin-beacon',
      '#gemineko-telemetry-archive-drawer',
      '#gemineko-telemetry-tooltip',
      '.gk-live-inline-wrap',
      '.gk-inline-meme-card',
      '#gemineko-meme-picker-pop',
    ].join(',');

    const SKIP_CONTAINER_SEL = '[data-testid="agent-response"],' + HARD_SKIP_CONTAINER_SEL;

    // 属性翻译仍允许覆盖输入框本身的 placeholder / data-placeholder / aria-placeholder，仅排除插件自绘容器与代码区
    const SKIP_ATTR_CONTAINER_SEL = [
      '[data-testid="planner-response-text"]',
      '[data-testid="agent-response"]',
      'pre',
      'code',
      '.monaco-editor',
      '#gemineko-cdp-composer-dock',
      '#gemineko-home-stage',
      '#gemineko-home-emblem',
      '#gemineko-conv-aurora',
      '#gemineko-corner-watermark',
      '#gemineko-dock-minibar',
      '#gemineko-privacy-ws-toggle',
      '#gemineko-privacy-ws-showcase',
      '#gemineko-context-menu',
      '#gemineko-ask-cat-stage',
      '#gemineko-home-right-workshop',
      '#gemineko-reasoning-pill-trigger',
      '#gemineko-reasoning-slider-pop',
      '#gemineko-model-selector-pop',
      '#gemineko-telemetry-deck-trigger',
      '#gemineko-telemetry-deck-panel',
      '#gemineko-telemetry-pin-beacon',
      '#gemineko-telemetry-archive-drawer',
      '#gemineko-telemetry-tooltip',
      '.gk-live-inline-wrap',
      '.gk-inline-meme-card',
      '#gemineko-meme-picker-pop',
    ].join(',');

    const ATTR_NAMES = ['placeholder', 'data-placeholder', 'aria-placeholder', 'title', 'aria-label'];
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'PRE', 'CODE', 'TEXTAREA', 'SVG', 'HEAD', 'NOSCRIPT']);
    const MAX_INCREMENTAL_BATCH = 64;

    let nodeStateMap = new WeakMap();
    let attrStateMap = new WeakMap();
    const trackedNodes = new Set();
    const trackedEls = new Set();
    const pendingRoots = new Set();
    let cfg = initialCfg && typeof initialCfg === 'object' ? initialCfg : {};
    let observer = null;
    let flushTimer = null;
    let pruneTimer = null;
    let clickRescanTimer = null;
    let lastFocusRescanAt = 0;
    let listenersBound = false;
    let applying = false;
    let disposed = false;

    function detectHostOfficialZhUi() {
      try {
        const docLang = String(document.documentElement?.getAttribute?.('lang') || document.documentElement?.lang || '').toLowerCase();
        if (docLang.startsWith('zh')) return true;
        if (typeof document.querySelector === 'function') {
          const chromeSelectors = [
            '[data-testid="settings-button"]',
            '[data-testid="new-conversation-button"]',
            '[data-testid="automations-button"]',
            '[data-testid="title-menu-bar"]',
          ];
          for (let i = 0; i < chromeSelectors.length; i += 1) {
            const el = document.querySelector(chromeSelectors[i]);
            if (el && /[\\u4e00-\\u9fff]/.test(String(el.textContent || el.getAttribute?.('aria-label') || ''))) {
              return true;
            }
          }
        }
      } catch {}
      return false;
    }

    function resolveEffectiveStyle() {
      if (cfg.enabled === false) return 'off';
      const i18n = cfg.i18n && typeof cfg.i18n === 'object' ? cfg.i18n : {};
      const mode = i18n.mode || 'auto';
      if (mode === 'off') return 'off';
      if (mode === 'zh' || mode === 'neko-zh') return mode;
      const navLang = String((navigator && (navigator.language || (navigator.languages && navigator.languages[0]))) || '').toLowerCase();
      if (!navLang.startsWith('zh') && !detectHostOfficialZhUi()) return 'off';
      return i18n.autoChineseStyle === 'zh' ? 'zh' : 'neko-zh';
    }

    function formatDurationZh(text) {
      return String(text)
        .replace(/(\\d+)\\s*days?\\s*,\\s*/gi, '$1 天 ')
        .replace(/(\\d+)\\s*hours?\\s*,\\s*/gi, '$1 小时 ')
        .replace(/\\b(\\d+)\\s*days?\\b/gi, '$1 天')
        .replace(/\\b(\\d+)\\s*hours?\\b/gi, '$1 小时')
        .replace(/\\b(\\d+)\\s*minutes?\\b/gi, '$1 分钟')
        .replace(/\\s{2,}/g, ' ');
    }

    function lookupExact(trimmed, dict, lowerDict) {
      if (Object.prototype.hasOwnProperty.call(dict, trimmed)) return dict[trimmed];
      const normDots = trimmed.includes('…') ? trimmed.replace(/…/g, '...') : trimmed;
      if (normDots !== trimmed && Object.prototype.hasOwnProperty.call(dict, normDots)) return dict[normDots];
      if (normDots.includes(' ') || normDots.endsWith('...')) {
        const low = normDots.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(lowerDict, low)) return lowerDict[low];
      }
      return null;
    }

    function translateRaw(rawText, style, elHint, isAttr = false) {
      if (style === 'off' || typeof rawText !== 'string' || !rawText) return null;
      const trimmed = rawText.trim();
      if (!trimmed || trimmed.length > 260 || /^Antigravity$/i.test(trimmed)) return null;

      const isNeko = style !== 'zh';
      const hasLatin = /[A-Za-z]/.test(trimmed);
      const hasCjk = /[\\u4e00-\\u9fff]/.test(trimmed);
      if (!hasLatin && (!isNeko || !hasCjk)) return null;

      // 保护用户项目文件夹名与对话标题文本节点（非按钮/非工具提示/非时间戳）不被误替换
      if (!isAttr && elHint && elHint.closest) {
        const inProjectHdr = Boolean(elHint.closest('[data-testid="project-header"]'));
        const inConvRow = Boolean(elHint.closest('[data-testid="conversation-row-sidebar"]'));
        if ((inProjectHdr || inConvRow) && !elHint.closest('button, [role="button"], [role="menuitem"], [role="tooltip"]')) {
          const isTimestamp = inConvRow && /^(?:just\\s+now|刚刚|\\d+\\s*[smhd]|\\d+\\s*(?:秒|分钟|小时|天)前|\\d+\\s*(?:s|m|h|d|secs?|mins?|hrs?|days?)\\s*ago)$/i.test(trimmed);
          if (!isTimestamp) return null;
        }
      }

      const privacyMask = Boolean(cfg && cfg.privacyHideWorkspaces) ||
        (document.documentElement && document.documentElement.getAttribute('data-gk-privacy-workspaces') === '1');
      const dict = isNeko ? EXACT_NEKO : EXACT_ZH;
      const lowerDict = isNeko ? LOWER_NEKO : LOWER_ZH;
      let hit = hasLatin ? lookupExact(trimmed, dict, lowerDict) : null;

      if (!hit && hasLatin) {
        for (const p of PATTERNS) {
          if (p.regex.test(trimmed)) {
            let tpl = isNeko ? p.neko : p.zh;
            if (privacyMask && p.maskName) {
              const alias = isNeko ? '喵主' : '指挥官';
              tpl = tpl.replace(/\\$1\\s*喵/g, alias).replace(/\\$1/g, alias);
            }
            hit = trimmed.replace(p.regex, tpl);
            if (p.formatDuration || p.id === 'quota-refresh-weekly' || p.id === 'quota-refresh-5h') {
              hit = formatDurationZh(hit);
            }
            break;
          }
        }
        // 仅在侧栏对话行短时间戳节点内替换裸 "14m"/"2d"
        if (!hit && elHint && elHint.closest && elHint.closest('[data-testid="conversation-row-sidebar"]')) {
          const m = /^(\\d+)\\s*([smhd])$/i.exec(trimmed);
          if (m) {
            const unitMap = { s: '秒前', m: '分钟前', h: '小时前', d: '天前' };
            hit = m[1] + (unitMap[m[2].toLowerCase()] || '');
          }
        }
      }

      // 官方简体中文（纯中文与中英混排）-> 哈基米萌系中文
      if (!hit && isNeko && hasCjk) {
        hit = lookupExact(trimmed, ZH_TO_NEKO, LOWER_ZH_TO_NEKO);
        if (!hit) {
          for (const p of ZH_PATTERNS) {
            if (p.regex.test(trimmed)) {
              let tpl = p.neko;
              if (privacyMask && p.maskName) {
                tpl = tpl.replace(/\\$1\\s*喵/g, '喵主').replace(/\\$1/g, '喵主');
              }
              hit = trimmed.replace(p.regex, tpl);
              break;
            }
          }
        }
      }

      if (!hit && privacyMask) {
        const zhGreetingRe = /^(见到你真开心，|欢迎回窝，|欢迎回来，|很高兴见到你，|哈基米向你问好，|你好，|嗨\\s+|喵呜\\s+)([A-Za-z0-9_.-]+)(\\s*喵)?([！!，,。?？].*)?$/;
        const gm = zhGreetingRe.exec(trimmed);
        if (gm) {
          const alias = isNeko ? '喵主' : '指挥官';
          const lead = rawText.match(/^\\s*/)?.[0] || '';
          const trail = rawText.match(/\\s*$/)?.[0] || '';
          return lead + gm[1] + alias + (gm[4] || '') + trail;
        }
      }
      if (!hit || hit === trimmed) return null;
      const lead = rawText.match(/^\\s*/)?.[0] || '';
      const trail = rawText.match(/\\s*$/)?.[0] || '';
      return lead + hit + trail;
    }

    function getNextSiblingNode(node) {
      if (!node) return null;
      if (node.nextSibling !== undefined) return node.nextSibling;
      const list = node.parentNode && node.parentNode.children;
      if (!Array.isArray(list)) return null;
      const idx = list.indexOf(node);
      return idx >= 0 && idx + 1 < list.length ? list[idx + 1] : null;
    }

    function translateSplitDurationPrefix(node, rawText, style, parent) {
      if (style === 'off' || typeof rawText !== 'string' || !rawText) return null;
      const trimmed = rawText.trim();
      const isNeko = style !== 'zh';
      const enM = /^(Worked|Thought|Thinking)\\s+for$/i.exec(trimmed);
      const zhM = !enM && isNeko ? /^(已工作|工作了|已思考|思考了|思考中|正在思考)$/.exec(trimmed) : null;
      if (!enM && !zhM) return null;
      let sib = getNextSiblingNode(node);
      if (!sib && parent && parent.tagName === 'SPAN') {
        sib = getNextSiblingNode(parent);
      }
      if (!sib) return null;
      const sibTxt = String(sib.nodeType === 3 ? sib.nodeValue : sib.textContent || '');
      if (!/^\\s*\\d+\\s*(?:ms|s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|秒|分钟|分|小时|天)(?:\\b|\\s|$)/i.test(sibTxt)) {
        return null;
      }
      let prefix = '';
      if (enM) {
        const kw = enM[1].toLowerCase();
        prefix = kw === 'worked'
          ? (isNeko ? '猫猫打工' : '已工作')
          : kw === 'thought'
            ? (isNeko ? '转猫脑' : '已思考')
            : (isNeko ? '猫脑运转' : '思考中');
      } else {
        const kw = zhM[1];
        prefix = kw === '已工作' || kw === '工作了'
          ? '猫猫打工'
          : (kw === '已思考' || kw === '思考了')
            ? '转猫脑'
            : '猫脑运转';
      }
      const lead = rawText.match(/^\\s*/)?.[0] || '';
      const trail = rawText.match(/\\s*$/)?.[0] || '';
      return lead + prefix + trail;
    }

    function shouldSkipElement(el) {
      if (!el || el.nodeType !== 1) return true;
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.closest && el.closest(HARD_SKIP_CONTAINER_SEL)) return true;
      if (el.closest && el.closest('[data-testid="agent-response"]')) {
        return !el.closest(ALLOWED_IN_AGENT_RESP_SEL);
      }
      return false;
    }

    function shouldSkipAttrElement(el) {
      if (!el || el.nodeType !== 1) return true;
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'PRE' || tag === 'CODE' || tag === 'SVG') return true;
      return Boolean(el.closest && el.closest(SKIP_ATTR_CONTAINER_SEL));
    }

    function processTextNode(node, style) {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) return;
      const cur = node.nodeValue || '';
      let rec = nodeStateMap.get(node);
      if (!rec) {
        rec = { orig: cur, applied: null };
        nodeStateMap.set(node, rec);
      } else if (cur !== rec.applied && cur !== rec.orig) {
        // React 复用同一 Text 节点并写入了新英文内容：刷新原文本基准，绝不回写旧缓存
        rec.orig = cur;
        rec.applied = null;
      }

      if (style === 'off') {
        if (rec.applied !== null && cur === rec.applied) {
          if (cur !== rec.orig) node.nodeValue = rec.orig;
          rec.applied = null;
        }
        return;
      }

      const next = translateRaw(rec.orig, style, parent) || translateSplitDurationPrefix(node, rec.orig, style, parent);
      if (next) {
        if (cur !== next) node.nodeValue = next;
        rec.applied = next;
        trackedNodes.add(node);
      } else if (rec.applied !== null && cur === rec.applied) {
        if (cur !== rec.orig) node.nodeValue = rec.orig;
        rec.applied = null;
      }
    }

    function processElementAttrs(el, style) {
      if (shouldSkipAttrElement(el)) return;
      let stateRec = attrStateMap.get(el);
      for (const attr of ATTR_NAMES) {
        const cur = el.getAttribute(attr);
        if (cur == null) {
          if (stateRec && stateRec[attr]) delete stateRec[attr];
          continue;
        }
        if (!stateRec) {
          stateRec = {};
          attrStateMap.set(el, stateRec);
        }
        let rec = stateRec[attr];
        if (!rec) {
          rec = { orig: cur, applied: null };
          stateRec[attr] = rec;
        } else if (cur !== rec.applied && cur !== rec.orig) {
          // 宿主主动更新了 placeholder/aria-label，同步更新 orig 基准
          rec.orig = cur;
          rec.applied = null;
        }

        if (style === 'off') {
          if (rec.applied !== null && cur === rec.applied) {
            if (cur !== rec.orig) el.setAttribute(attr, rec.orig);
            rec.applied = null;
          }
          continue;
        }

        const next = translateRaw(rec.orig, style, el, true);
        if (next) {
          if (cur !== next) el.setAttribute(attr, next);
          rec.applied = next;
          trackedEls.add(el);
        } else if (rec.applied !== null && cur === rec.applied) {
          if (cur !== rec.orig) el.setAttribute(attr, rec.orig);
          rec.applied = null;
        }
      }
    }

    function walkTriggerTextNodes(triggerEl, style, shadowRoots) {
      if (!triggerEl || triggerEl.nodeType !== 1) return;
      if (triggerEl.closest && triggerEl.closest(HARD_SKIP_CONTAINER_SEL)) return;
      const acceptTriggerNode = (node) => {
        if (node.nodeType === 1) {
          if (SKIP_TAGS.has(node.tagName) || (node.matches && node.matches(HARD_SKIP_CONTAINER_SEL))) {
            return NodeFilter.FILTER_REJECT;
          }
          if (node.shadowRoot) shadowRoots.push(node.shadowRoot);
          return NodeFilter.FILTER_SKIP;
        }
        return node.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      };
      const tw = document.createTreeWalker(
        triggerEl,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        { acceptNode: acceptTriggerNode },
      );
      let tn;
      while ((tn = tw.nextNode())) {
        processTextNode(tn, style);
      }
    }

    function walkSubtree(rootEl, style) {
      const targetRoot = rootEl || document.body || document.documentElement;
      if (!targetRoot) return;
      const wasApplying = applying;
      applying = true;
      try {
        if (targetRoot.nodeType === 3) {
          processTextNode(targetRoot, style);
          return;
        }
        const shadowRoots = [];
        if (targetRoot.nodeType === 1) {
          processElementAttrs(targetRoot, style);
          if (targetRoot.shadowRoot) shadowRoots.push(targetRoot.shadowRoot);
        }
        if (targetRoot.querySelectorAll) {
          const attrEls = targetRoot.querySelectorAll('[placeholder], [data-placeholder], [aria-placeholder], [title], [aria-label]');
          for (const el of attrEls) processElementAttrs(el, style);
        }

        const isAgentRespRoot = Boolean(
          targetRoot.nodeType === 1 &&
          targetRoot.closest &&
          targetRoot.closest('[data-testid="agent-response"]') &&
          !targetRoot.closest(ALLOWED_IN_AGENT_RESP_SEL)
        );
        const isHardSkippedRoot = Boolean(
          targetRoot.nodeType === 1 &&
          (SKIP_TAGS.has(targetRoot.tagName) || (targetRoot.closest && targetRoot.closest(HARD_SKIP_CONTAINER_SEL)))
        );

        if (!isHardSkippedRoot && !isAgentRespRoot) {
          const acceptNode = (node) => {
            if (node.nodeType === 1) {
              if (SKIP_TAGS.has(node.tagName) || (node.matches && node.matches(SKIP_CONTAINER_SEL))) {
                return NodeFilter.FILTER_REJECT;
              }
              if (node.shadowRoot) shadowRoots.push(node.shadowRoot);
              return NodeFilter.FILTER_SKIP;
            }
            return node.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          };

          const walker = document.createTreeWalker(
            targetRoot,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            { acceptNode },
          );
          let n;
          while ((n = walker.nextNode())) {
            processTextNode(n, style);
          }
        }

        if (!isHardSkippedRoot && targetRoot.querySelectorAll) {
          const nestedTriggers = targetRoot.querySelectorAll(ALLOWED_IN_AGENT_RESP_SEL);
          for (const trg of nestedTriggers) {
            if (trg.closest && trg.closest('[data-testid="agent-response"]')) {
              walkTriggerTextNodes(trg, style, shadowRoots);
            }
          }
        }

        for (const sr of shadowRoots) {
          walkSubtree(sr, style);
        }
      } catch {} finally {
        if (!wasApplying) {
          // 吞掉本轮改写产生的自身变更记录，防止空转二次触发 observer
          try { observer?.takeRecords?.(); } catch {}
          applying = false;
        }
      }
    }

    function pruneTrackedRefs() {
      if (trackedNodes.size > 600) {
        for (const n of trackedNodes) {
          if (!n || !n.isConnected) trackedNodes.delete(n);
        }
      }
      if (trackedEls.size > 400) {
        for (const el of trackedEls) {
          if (!el || !el.isConnected) trackedEls.delete(el);
        }
      }
    }

    function restoreAllOriginal() {
      applying = true;
      try {
        for (const node of trackedNodes) {
          if (!node || !node.isConnected) continue;
          const rec = nodeStateMap.get(node);
          if (rec && rec.applied !== null && node.nodeValue === rec.applied) {
            if (node.nodeValue !== rec.orig) node.nodeValue = rec.orig;
            rec.applied = null;
          }
        }
        for (const el of trackedEls) {
          if (!el || !el.isConnected) continue;
          const stateRec = attrStateMap.get(el);
          if (!stateRec) continue;
          for (const [k, rec] of Object.entries(stateRec)) {
            if (!rec || rec.applied === null) continue;
            const cur = el.getAttribute(k);
            if (cur === rec.applied) {
              if (cur !== rec.orig) el.setAttribute(k, rec.orig);
              rec.applied = null;
            }
          }
        }
        trackedNodes.clear();
        trackedEls.clear();
        pendingRoots.clear();
        nodeStateMap = new WeakMap();
        attrStateMap = new WeakMap();
      } catch {} finally {
        try { observer?.takeRecords?.(); } catch {}
        applying = false;
      }
    }

    function flushPending() {
      flushTimer = null;
      if (disposed || applying) return;
      const style = resolveEffectiveStyle();
      if (style === 'off') {
        pendingRoots.clear();
        return;
      }
      if (pendingRoots.size === 0) return;

      // 严禁批大小超限时退化为整树 walkSubtree(document.body)：改为有界增量切片扫描，剩余节点顺延下一帧
      const batch = [];
      for (const node of pendingRoots) {
        pendingRoots.delete(node);
        if (node && node.isConnected) {
          batch.push(node);
          if (batch.length >= MAX_INCREMENTAL_BATCH) break;
        }
      }
      if (batch.length === 0) return;

      const rootSet = new Set(batch);
      for (const root of batch) {
        if (!root || !root.isConnected) continue;
        // 祖先节点也在本次队列中时直接合并跳过，避免重复子树扫描
        let redundant = false;
        let cur = root.parentNode;
        while (cur) {
          if (rootSet.has(cur)) { redundant = true; break; }
          cur = cur.parentNode;
        }
        if (!redundant) walkSubtree(root, style);
      }

      if (pendingRoots.size > 0 && !disposed) {
        scheduleFlush();
      }
    }

    function enqueueNode(node) {
      if (!node || !node.isConnected) return;
      if (node.nodeType === 3) {
        const p = node.parentElement;
        if (!p || shouldSkipElement(p)) return;
        pendingRoots.add(node);
        return;
      }
      if (node.nodeType === 1) {
        if (SKIP_TAGS.has(node.tagName) && node.tagName !== 'TEXTAREA') return;
        if (node.closest && node.closest(HARD_SKIP_CONTAINER_SEL)) {
          if (shouldSkipAttrElement(node)) return;
          const hasAttr = ATTR_NAMES.some((a) => node.hasAttribute && node.hasAttribute(a));
          if (!hasAttr) return;
          pendingRoots.add(node);
          return;
        }
        if (node.closest && node.closest('[data-testid="agent-response"]')) {
          if (node.closest(ALLOWED_IN_AGENT_RESP_SEL)) {
            pendingRoots.add(node);
            return;
          }
          if (node.querySelectorAll) {
            const nested = node.querySelectorAll(ALLOWED_IN_AGENT_RESP_SEL);
            for (let i = 0; i < nested.length; i++) {
              if (!nested[i].closest || !nested[i].closest(HARD_SKIP_CONTAINER_SEL)) {
                pendingRoots.add(nested[i]);
              }
            }
          }
          return;
        }
        if (shouldSkipAttrElement(node)) return;
        if (shouldSkipElement(node)) {
          // 对跳过容器（如 contenteditable 输入框），仅允许包含待翻属性的元素入队
          const hasAttr = ATTR_NAMES.some((a) => node.hasAttribute && node.hasAttribute(a));
          if (!hasAttr) return;
        }
        pendingRoots.add(node);
      }
    }

    function scheduleFlush() {
      // 固定节流窗口（不 clearTimeout），彻底消灭高频 DOM 更新导致的防抖饥饿
      if (flushTimer || disposed) return;
      flushTimer = setTimeout(flushPending, 90);
    }

    function rescan(targetRoot) {
      if (disposed || applying) return;
      const style = resolveEffectiveStyle();
      if (style === 'off') return;
      const host = targetRoot || document.body || document.documentElement;
      if (host) walkSubtree(host, style);
    }

    function onDocClickRescan(ev) {
      if (disposed || clickRescanTimer) return;
      if (resolveEffectiveStyle() === 'off') return;
      const t = ev?.target;
      const isUiChromeClick = Boolean(
        t && typeof t.closest === 'function' &&
        t.closest('aside, header, nav, [role="menu"], [role="dialog"], [data-testid="title-menu-bar"], [data-testid="settings-button"], [data-testid="model-selector-trigger"], [data-testid="permissions-selector-trigger"]')
      );
      clickRescanTimer = setTimeout(() => {
        clickRescanTimer = null;
        if (disposed) return;
        const style = resolveEffectiveStyle();
        if (style === 'off') return;
        const overlays = document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .agy-overlay, [cmdk-list], [data-radix-popper-content-wrapper], [data-floating-ui-portal]');
        if (overlays.length > 0) {
          for (const ov of overlays) walkSubtree(ov, style);
        } else if (isUiChromeClick) {
          const chromeHost = document.querySelector('aside.bg-sidebar, [data-testid="title-menu-bar"]');
          if (chromeHost) walkSubtree(chromeHost, style);
        }
      }, 120);
    }

    function onWinFocusOrVisible() {
      if (disposed) return;
      if (typeof document.hidden === 'boolean' && document.hidden) return;
      const now = Date.now();
      if (now - lastFocusRescanAt < 2000) return;
      lastFocusRescanAt = now;
      rescan();
    }

    function ensureListeners() {
      if (listenersBound) return;
      listenersBound = true;
      document.addEventListener('click', onDocClickRescan, true);
      window.addEventListener('focus', onWinFocusOrVisible);
      document.addEventListener('visibilitychange', onWinFocusOrVisible);
      if (!pruneTimer) {
        // 废除 1500ms 定时全树 walkSubtree 盲扫，仅每 30 秒做一次纯内存失联引用裁剪
        pruneTimer = setInterval(() => {
          if (disposed || applying) return;
          pruneTrackedRefs();
        }, 30_000);
      }
    }

    function stopListeners() {
      if (clickRescanTimer) { clearTimeout(clickRescanTimer); clickRescanTimer = null; }
      if (pruneTimer) { clearInterval(pruneTimer); pruneTimer = null; }
      if (listenersBound) {
        listenersBound = false;
        document.removeEventListener('click', onDocClickRescan, true);
        window.removeEventListener('focus', onWinFocusOrVisible);
        document.removeEventListener('visibilitychange', onWinFocusOrVisible);
      }
    }

    function ensureObserver() {
      const targetRoot = document.documentElement || document.body;
      if (observer || !targetRoot) return;
      observer = new MutationObserver((records) => {
        if (disposed || applying) return;
        const style = resolveEffectiveStyle();
        if (style === 'off') return;
        if (!records || records.length === 0) {
          enqueueNode(document.body || document.documentElement);
        } else {
          // 同批次按父节点缓存跳过判定，避免流式刷字时成百条相邻记录反复爬祖先链执行 closest()
          const childSkipCache = new Map();
          const charSkipCache = new Map();
          for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            if (rec.type === 'childList') {
              const parentEl = rec.target && rec.target.nodeType === 1 ? rec.target : rec.target?.parentElement;
              if (parentEl) {
                let skipChild = childSkipCache.get(parentEl);
                if (skipChild === undefined) {
                  const inAgentRespChrome = Boolean(
                    parentEl.closest &&
                    parentEl.closest('[data-testid="agent-response"]') &&
                    !parentEl.closest(HARD_SKIP_CONTAINER_SEL)
                  );
                  skipChild = Boolean(shouldSkipElement(parentEl) && shouldSkipAttrElement(parentEl) && !inAgentRespChrome);
                  childSkipCache.set(parentEl, skipChild);
                }
                if (skipChild) continue;
              }
              const added = rec.addedNodes;
              for (let j = 0; j < added.length; j++) {
                enqueueNode(added[j]);
              }
            } else if (rec.type === 'characterData') {
              const p = rec.target?.parentElement;
              if (!p) continue;
              let skipChar = charSkipCache.get(p);
              if (skipChar === undefined) {
                skipChar = Boolean(shouldSkipElement(p));
                charSkipCache.set(p, skipChar);
              }
              if (skipChar) continue;
              enqueueNode(rec.target);
            } else if (rec.type === 'attributes') {
              enqueueNode(rec.target);
            }
          }
        }
        if (pendingRoots.size > 0) scheduleFlush();
      });
      observer.observe(targetRoot, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTR_NAMES,
      });
    }

    function stopObserver() {
      if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
      pendingRoots.clear();
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      stopListeners();
    }

    function applyConfig(nextCfg) {
      if (disposed) return;
      cfg = nextCfg && typeof nextCfg === 'object' ? nextCfg : {};
      const style = resolveEffectiveStyle();
      if (style === 'off') {
        stopObserver();
        restoreAllOriginal();
        return;
      }
      const host = document.body || document.documentElement;
      if (host) walkSubtree(host, style);
      ensureObserver();
      ensureListeners();
    }

    function unmount() {
      disposed = true;
      stopObserver();
      restoreAllOriginal();
      if (window.__GEMINEKO_I18N_API__) {
        window.__GEMINEKO_I18N_API__ = null;
      }
    }

    function getStats() {
      let aliveNodes = 0;
      for (const n of trackedNodes) {
        if (n && n.isConnected) aliveNodes += 1;
      }
      let aliveAttrs = 0;
      for (const e of trackedEls) {
        if (e && e.isConnected) aliveAttrs += 1;
      }
      return {
        effectiveStyle: resolveEffectiveStyle(),
        mode: cfg?.i18n?.mode || 'auto',
        autoChineseStyle: cfg?.i18n?.autoChineseStyle || 'neko-zh',
        translatedTextNodes: aliveNodes,
        translatedAttrElements: aliveAttrs,
        observerActive: Boolean(observer),
      };
    }

    applyConfig(cfg);
    const api = { applyConfig, rescan, unmount, getStats, resolveEffectiveStyle };
    window.__GEMINEKO_I18N_API__ = api;
    return api;
  }
  `;
}
