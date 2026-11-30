export const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const ROWS = 10
export const TOTAL_WEEKS = 20
export const CATEGORIES = ['公共基础课', '专业核心课', '自选课', '专业实践', '学术交流', '未分类']

export interface CourseTimeSlot {
  day: number // 1-7 周一到周日
  start: number // 开始节次
  end: number // 结束节次
  dates?: string[] // 精确上课日期；缺省沿用每周规则，空数组表示没有课次
  startTime?: string // 原始开始时间 HH:mm，优先于节次时间表
  endTime?: string // 原始结束时间 HH:mm
  teacher?: string // 当前时段教师，缺省使用课程默认值
  room?: string // 当前时段地点，缺省使用课程默认值
}

export interface Course extends CourseTimeSlot {
  id: number
  semesterId?: string
  name: string
  teacher: string
  room: string
  credit: number
  creditPending?: boolean // 导入来源未提供学分，0 只是存储占位
  importedFrom?: string
  importKey?: string
  category: string
  sub: string
  parity: 'all' | 'odd' // 全周 / 仅单周
  weeksText: string
  note: string
  colorIdx: number
  slots?: CourseTimeSlot[] // 多时段（缺省时回落到 day/start/end）
  deletedAt?: number // 软删除时间戳，存在即位于回收站
}

/** 学期 / 课表 */
export interface Semester {
  id: string
  name: string
  startDate: string // 开学第一周起始日 YYYY-MM-DD
  totalWeeks: number
  periodsPerDay: number
  periodTimes: { start: string; end: string }[]
  weekStart: 1 | 0 // 1=周一开头，0=周日开头
  holidays: string[] // 节假日 YYYY-MM-DD
  createdAt: string
}

export type BgMode = 'default' | 'gradient' | 'image'

/** 全局设置（持久化） */
export interface AppSettings {
  appliedImports?: string[]
  themeKey: string
  cardAlpha: number
  rowH: number
  cornerRadius: number
  showSat: boolean
  showSun: boolean
  showNonCurrentWeek: boolean
  simpleMode: boolean
  seasonFx: boolean
  bgMode: BgMode
  bgUrl: string | null
  weekOffset: number
  lastLightTheme: string
}

export const COURSES: Course[] = [
  { id: 1, name: '示例：程序设计', teacher: '示例教师甲', room: '示例教室 A', credit: 3, category: '专业核心课', sub: '计算机', day: 1, start: 1, end: 2, parity: 'all', weeksText: '全周', note: '虚构演示课程，可自行编辑或删除', colorIdx: 6 },
  { id: 2, name: '示例：创意实践', teacher: '示例教师乙', room: '示例实验室', credit: 2, category: '专业实践', sub: '设计', day: 2, start: 3, end: 4, parity: 'all', weeksText: '全周', note: '虚构演示课程', colorIdx: 5 },
  { id: 3, name: '示例：数据探索', teacher: '示例教师丙', room: '示例教室 B', credit: 3, category: '公共基础课', sub: '数据科学', day: 3, start: 5, end: 6, parity: 'all', weeksText: '全周', note: '虚构演示课程', colorIdx: 3 },
  { id: 4, name: '示例：科学阅读', teacher: '示例教师丁', room: '示例阅览室', credit: 2, category: '自选课', sub: '科学素养', day: 4, start: 1, end: 2, parity: 'all', weeksText: '全周', note: '虚构演示课程', colorIdx: 1 },
  { id: 5, name: '示例：逻辑训练', teacher: '示例教师戊', room: '示例教室 C', credit: 2, category: '公共基础课', sub: '逻辑', day: 5, start: 3, end: 4, parity: 'odd', weeksText: '仅单周', note: '虚构演示课程，仅展示单双周功能', colorIdx: 0 },
  { id: 6, name: '示例：表达工坊', teacher: '示例教师己', room: '示例线上课堂', credit: 1, category: '自选课', sub: '表达', day: 5, start: 7, end: 8, parity: 'all', weeksText: '全周', note: '虚构演示课程', colorIdx: 2 },
  { id: 7, name: '示例：开放交流', teacher: '示例主持人', room: '示例讨论室', credit: 1, category: '学术交流', sub: '', day: 6, start: 9, end: 10, parity: 'all', weeksText: '全周', note: '虚构演示课程', colorIdx: 8 }
]

export interface Theme {
  name: string
  dark: boolean
  primary: string
  primaryRgb: string
  pageBg: string
  surface: string
  surface2: string
  textMain: string
  textSub: string
  cardText: string
  weekendBg: string
  emptyBorder: string
  divider: string
  palette: string[]
}

export const THEMES: Record<string, Theme> = {
  qingdai: {
    name: '青黛', dark: false,
    primary: '#6786A7', primaryRgb: '103,134,167',
    pageBg: '#F7F5F2', surface: '#FFFFFF', surface2: '#EDEFF3',
    textMain: '#2F333C', textSub: '#8A909C', cardText: '#3F434E',
    weekendBg: '#F3F4F6', emptyBorder: '#D8DCE3', divider: '#ECEEF2',
    palette: ['#F5C7C9', '#F8DCC2', '#F4EDD3', '#CDE3D1', '#A8C9B7', '#99B6CE', '#6786A7', '#E5B0A6', '#B2979C', '#5B5F6B']
  },
  hailan: {
    name: '海蓝', dark: false,
    primary: '#3B82F6', primaryRgb: '59,130,246',
    pageBg: '#F5F8FF', surface: '#FFFFFF', surface2: '#E9EFF9',
    textMain: '#2F333C', textSub: '#8A909C', cardText: '#3F434E',
    weekendBg: '#F3F4F6', emptyBorder: '#D8DCE3', divider: '#E8EDF5',
    palette: ['#DBEAFE', '#BFDBFE', '#93C5FD', '#C7D2FE', '#BAE6FD', '#A5B4FC']
  },
  nuanxing: {
    name: '暖杏', dark: false,
    primary: '#C96F5B', primaryRgb: '201,111,91',
    pageBg: '#FBF6F1', surface: '#FFFFFF', surface2: '#F3EAE1',
    textMain: '#2F333C', textSub: '#96908A', cardText: '#3F434E',
    weekendBg: '#F3F4F6', emptyBorder: '#E0D8CE', divider: '#F0E8DF',
    palette: ['#F5C7C9', '#F8DCC2', '#E5B0A6', '#F4EDD3', '#B2979C', '#CDE3D1']
  },
  moye: {
    name: '墨夜', dark: true,
    primary: '#8FA8C8', primaryRgb: '143,168,200',
    pageBg: '#23262E', surface: '#2C303A', surface2: '#343947',
    textMain: '#E8EAF0', textSub: '#9AA1B0', cardText: '#E8EAF0',
    weekendBg: '#1F2229', emptyBorder: '#3A404D', divider: '#363B47',
    palette: ['#3A4152', '#46506B', '#525C55', '#5E5350', '#4A4556', '#3E4C5E']
  }
}

export const THEME_KEYS = ['qingdai', 'hailan', 'nuanxing', 'moye']

/** 节次时间表（1-10 节） */
export const PERIOD_TIMES: { period: number; start: string; end: string }[] = [
  { period: 1, start: '08:00', end: '08:45' },
  { period: 2, start: '08:55', end: '09:40' },
  { period: 3, start: '10:00', end: '10:45' },
  { period: 4, start: '10:55', end: '11:40' },
  { period: 5, start: '12:30', end: '13:15' },
  { period: 6, start: '13:25', end: '14:10' },
  { period: 7, start: '14:30', end: '15:15' },
  { period: 8, start: '15:25', end: '16:10' },
  { period: 9, start: '16:30', end: '17:15' },
  { period: 10, start: '17:25', end: '18:10' }
]

/** 科研论文推送（演示数据，按领域分组） */
export interface PaperItem {
  id?: string
  title: string
  venue: string
  date: string
  tag: string
  authors: string
  abstract: string
  url: string
  reason?: string
}

export const PAPER_FEEDS: Record<string, PaperItem[]> = {
  智能体: [
    {
      title: 'AgentBoard: 多智能体协作系统的可观测性分析平台',
      venue: 'arXiv', date: '11-28', tag: '多智能体',
      authors: 'Chen et al. (Tsinghua)',
      abstract: '提出 AgentBoard，一个面向多智能体协作过程的开源可观测性平台。通过轨迹回放、消息流分析与贡献度归因三类视图，帮助研究者定位协作失效的根因。在 12 个协作基准上的案例研究表明，该平台可将调试时间缩短约 40%。',
      url: 'https://arxiv.org/abs/2611.16842'
    },
    {
      title: 'ToolChain-RL：基于强化学习的工具调用智能体训练框架',
      venue: 'NeurIPS 2026', date: '11-25', tag: '工具调用',
      authors: 'Wang et al. (PKU)',
      abstract: '将工具调用建模为马尔可夫决策过程，用分层强化学习同时学习"选哪个工具"与"怎么填参数"。在 ToolBench 与自建 ToolChainBench 上，较 SFT 基线提升 12.7% 的任务成功率，且在未见过的工具上表现出良好的泛化。',
      url: 'https://arxiv.org/abs/2611.15207'
    },
    {
      title: '长程规划智能体的记忆压缩与检索机制综述',
      venue: 'ACL 2026', date: '11-21', tag: '综述',
      authors: 'Liu & Zhang (Fudan)',
      abstract: '系统梳理了 2023-2026 年间智能体记忆机制的 87 项工作，将现有方法归纳为"摘要式压缩、分层存储、检索增强"三条技术路线，并指出跨任务记忆迁移是当前最大瓶颈，展望了睡眠压缩（sleep consolidation）方向的潜力。',
      url: 'https://arxiv.org/abs/2611.13980'
    }
  ],
  大模型: [
    {
      title: '稀疏注意力变体在长上下文推理中的实证比较',
      venue: 'ICLR 2027 投稿', date: '11-27', tag: '长上下文',
      authors: 'Zhao et al. (SJTU)',
      abstract: '在统一算力预算下对 9 种稀疏注意力变体进行控制变量实验，覆盖 128K 上下文的 6 类任务。发现滑动窗口类方法在检索任务上系统性偏弱，而块状稀疏配合全局 token 在长程依赖任务中性价比最高。',
      url: 'https://arxiv.org/abs/2611.16033'
    },
    {
      title: 'MoE 路由稳定性：专家负载均衡的新损失函数',
      venue: 'arXiv', date: '11-24', tag: 'MoE',
      authors: 'Sun et al. (ZJU)',
      abstract: '指出传统辅助负载均衡损失与主损失存在梯度冲突，提出基于最优传输的路由正则项。在 8×7B MoE 模型上，训练崩溃率从 23% 降至 2%，下游平均性能提升 1.4 个点。',
      url: 'https://arxiv.org/abs/2611.14512'
    },
    {
      title: '小型语言模型的蒸馏新范式：能力迁移而非 logits 迁移',
      venue: 'EMNLP 2026', date: '11-19', tag: '蒸馏',
      authors: 'Li et al. (HIT)',
      abstract: '质疑"logits 蒸馏是小模型最优路径"的默认假设，提出以解题轨迹与自反思数据为核心的能力蒸馏方法。3B 学生模型在数学推理上达到 70B 教师 91% 的水平，显著优于同规模 logits 蒸馏。',
      url: 'https://arxiv.org/abs/2611.12987'
    }
  ],
  强化学习: [
    {
      title: '离线强化学习中的分布偏移校正：一致性视角',
      venue: 'NeurIPS 2026', date: '11-26', tag: '离线RL',
      authors: 'Gao et al. (USTC)',
      abstract: '将离线 RL 的保守性惩罚重新表述为分布偏移下的一致性约束，统一解释了 CQL、IQL 等方法的内在机制，并据此推导出更紧的策略约束项，在 D4RL 上平均提升 5.2%。',
      url: 'https://arxiv.org/abs/2611.15501'
    },
    {
      title: '基于世界模型的样本效率提升：Dreamer 系列十年回顾',
      venue: 'JMLR', date: '11-22', tag: '世界模型',
      authors: 'Hafner et al.',
      abstract: '回顾 Dreamer 系列从 2016 到 2026 的演进脉络，隔离分析隐空间设计、回报想象与策略学习三个组件的贡献，并开源统一实现基准，指出离散隐空间与长时程想象是未来样本效率的关键杠杆。',
      url: 'https://arxiv.org/abs/2611.14002'
    },
    {
      title: '多任务奖励建模中的冲突消解方法',
      venue: 'arXiv', date: '11-18', tag: '奖励设计',
      authors: 'Qian et al. (Nanjing Univ.)',
      abstract: '针对多目标奖励信号相互冲突导致策略震荡的问题，提出基于帕累托前沿估计的动态加权机制，在机器人操作与推荐两个场景中验证了训练稳定性与最终回报的同步提升。',
      url: 'https://arxiv.org/abs/2611.12456'
    }
  ],
  计算机视觉: [
    {
      title: '开放词汇分割的 Region-Level 对比预训练',
      venue: 'CVPR 2027 投稿', date: '11-27', tag: '开放词汇',
      authors: 'Xu et al. (CAS)',
      abstract: '提出在区域级别对齐视觉特征与文本嵌入的对比预训练框架，无需像素级标注即可获得高质量开放词汇分割能力，在 8 个零样本分割基准上平均 mIoU 提升 6.8。',
      url: 'https://arxiv.org/abs/2611.15990'
    },
    {
      title: '视频扩散模型的时间一致性正则化',
      venue: 'arXiv', date: '11-23', tag: '视频生成',
      authors: 'Feng et al. (Tencent AI Lab)',
      abstract: '分析视频扩散模型中的闪烁伪影来源，提出光流引导的时间一致性正则项，推理时即插即用、无需重训。用户研究中偏好率提升 34%，额外开销仅 7%。',
      url: 'https://arxiv.org/abs/2611.14330'
    },
    {
      title: '轻量化检测头在边缘设备上的实时推理优化',
      venue: 'ECCV 2026', date: '11-20', tag: '效率',
      authors: 'Deng et al. (Huawei)',
      abstract: '重新审视检测头设计中"精度-延迟"的帕累托边界，提出解耦动态稀疏分配策略，在 ARM 平台上将 YOLO 系检测头的延迟降低 41%，mAP 仅下降 0.3。',
      url: 'https://arxiv.org/abs/2611.13110'
    }
  ]
}

export const PAPER_FIELDS = ['智能体', '大模型', '强化学习', '计算机视觉']

/** 各领域 arXiv 最新论文列表页 */
export const FIELD_URLS: Record<string, string> = {
  智能体: 'https://arxiv.org/list/cs.MA/recent',
  大模型: 'https://arxiv.org/list/cs.CL/recent',
  强化学习: 'https://arxiv.org/list/cs.LG/recent',
  计算机视觉: 'https://arxiv.org/list/cs.CV/recent'
}
