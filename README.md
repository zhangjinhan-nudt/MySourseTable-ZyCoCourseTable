<div align="center">

<h1>ZyCo CourseTable</h1>
<p><strong>智能课程表 · 让课程、日程与科研有序相连</strong></p>
<p>微信小程序 &nbsp; / &nbsp; H5 开发预览 &nbsp; / &nbsp; 本地优先</p>

<p>
  <a href="app/package.json"><img src="https://img.shields.io/badge/Taro-4.1.9-6B8CAB?style=flat-square&amp;labelColor=253347" alt="Taro 4.1.9"></a>
  <a href="app/package.json"><img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&amp;labelColor=253347&amp;logo=react&amp;logoColor=61DAFB" alt="React 18"></a>
  <a href="app/package.json"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/Node.js-22.18%2B-6FA678?style=flat-square&amp;labelColor=253347&amp;logo=nodedotjs&amp;logoColor=6FA678" alt="Node.js 22.18 或更高版本"></a>
</p>

<p>
  <a href="#experience">核心体验</a> &nbsp; · &nbsp;
  <a href="#research">科研推荐</a> &nbsp; · &nbsp;
  <a href="#quick-start">快速开始</a> &nbsp; · &nbsp;
  <a href="#personal-data">个人课表</a> &nbsp; · &nbsp;
  <a href="#privacy">数据隐私</a> &nbsp; · &nbsp;
  <a href="#development">开发与测试</a>
</p>

<img src="assets/readme/hero.svg" alt="ZyCo CourseTable 品牌与功能示意" width="100%">
<p><sub>日程 · 课表 · 统计 · 我的</sub></p>

</div>

<a id="experience"></a>

## 课程之外，也关心你的每一天

先看下一堂课，再安排重要事项，最后留一点时间给感兴趣的研究。ZyCo 把这些动作放进四个相连的页面，用一致的玻璃材质、主题色和交互反馈组织信息。

<table>
<tr>
<td width="50%" valign="top">
<sub>01 / TIMETABLE</sub>
<h3>精确到每次上课</h3>
<p>同一门课，保留不同阶段的日期、时间、教师和教室。周课表、今日课程与课时统计共用排课规则。</p>
<p><strong>按周浏览 · 重叠分栏 · 多阶段排课</strong></p>
</td>
<td width="50%" valign="top">
<sub>02 / DAILY AGENDA</sub>
<h3>把重要的事放进今天</h3>
<p>当前课、下一堂课和倒计时一眼可见。考试、会议或个人事项可以自行添加，选择日期后继续查看和管理。</p>
<p><strong>课程状态 · 自定义事项 · 考试安排</strong></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<sub>03 / RESEARCH</sub>
<h3>让选课连接研究兴趣</h3>
<p>DeepSeek 结合真实课时与可编辑兴趣生成建议；arXiv 提供近期论文，保留原文信息并说明推荐理由。</p>
<p><strong>强度分析 · 科研建议 · 论文阅读</strong></p>
</td>
<td width="50%" valign="top">
<sub>04 / PERSONAL SPACE</sub>
<h3>一套属于自己的界面</h3>
<p>四套配色、全局图片背景和可调玻璃浓度。日程中的晴、云、雨、雪效果跟随当日天气，卡片与抽屉响应操作。</p>
<p><strong>主题同步 · 天气动效 · 本机保存</strong></p>
</td>
</tr>
</table>

<details>
<summary><strong>展开完整功能：四个页面、课程编辑、学期设置与手势</strong></summary>

四个主页面共享配色、背景和半透明玻璃卡片，课程信息、日期与操作分层显示。

| 页面 | 可以做什么 |
| --- | --- |
| 日程 | 查看当前课、下一堂课及开始／结束倒计时；管理自己的重要事项和考试；查看当地天气、今日强度、科研建议和论文推荐。 |
| 课表 | 按周浏览课程，选择日期查看当天安排，查看课程详情并编辑；重叠课程分栏显示，支持多时段和精确日期排课。 |
| 统计 | 查看已录入学分、课程类别占比和当前周的每日课时；点击柱形图查看对应日期的课程与时间。未填写的学分单独统计。 |
| 我的 | 编辑本机头像、昵称和介绍，使用微信登录入口，切换日间／夜间配色，进入课程管理与课表设置。 |

### 课程与学期

- 课程支持名称、教师、教室、学分、类别、备注、卡片颜色，以及每周／仅单周安排。
- 一门课可以保存多个时段。精确日期课程可为不同教学阶段分别保存日期、原始起止时间、教师和教室，日程、课表与统计使用同一套课次匹配规则。
- 编辑导入课程的名称、学分或备注时保留全部排课。修改教师或教室会明确提示应用到全部课次；手动多时段课程需要确认后才能改为单一时段。
- 学分留空表示“待补充”，填写 `0` 表示已确认零学分。待补充课程不计入学分汇总。
- 课程管理包含软删除、恢复和彻底删除；学期设置支持切换／新建学期、复制课程、调整开学日期、周数、节次时间、假日、周末显示和当前周偏移。
- 微信端可导出当前周课表图片；H5 使用文本复制方式导出。统计中的培养计划学分目标目前在 `app/src/pages/stats/index.tsx` 配置，尚无独立的培养方案编辑界面。

### 自定义日程

在日程页添加“事项”或“考试”，填写标题和日期，按需补充时间、地点与备注。时间可留空作为全天安排。保存后会显示在对应日期，也可以切换日期、查看后续安排、编辑或确认删除。

这些记录保存在当前设备，重新打开仍可读取。功能范围是页面内查看与管理，尚不提供后台通知或微信订阅消息。

### 主题、天气与交互

内置青黛、海蓝、暖杏和墨夜配色，支持渐变背景、自定义图片、玻璃浓度、课表行高与圆角设置。自定义背景应用到各页面，微信端保存为本地持久文件，H5 保存压缩后的图片数据。

页面支持卡片按压反馈、抽屉式详情和左右滑动切换主页面。当前手势约定是**向右滑进入右侧标签，向左滑进入左侧标签**，到边界不循环；竖向滚动、输入控件、多指操作和打开的弹层会阻止误切页。点击底栏直接切换，不播放手势方向动画。

天气可通过主动定位或手动选城获取，展示温度、降水概率、风速、体感及出行提醒。日程背景根据当日天气显示晴、云、雨或雪效果；未知或跨日缓存不会被当成当天的天气。可以关闭天气或天气动效，离开页面和打开弹层时暂停动态层；H5 也遵循系统的减少动态效果偏好。

</details>

<a id="research"></a>

## 从课程安排，走向下一篇值得读的论文

<img src="assets/readme/pipeline.svg" alt="推荐流程示意：理解课程与兴趣，检索近期论文，生成并校验个性化建议" width="100%">

**课程与兴趣决定检索方向，真实论文提供依据。** 模型生成强度结论、科研建议与阅读理由，论文的标题、作者、日期和原文链接保留 arXiv 来源。

<details>
<summary><strong>推荐机制：研究兴趣、检索范围、引用校验与失败处理</strong></summary>

日程页的今日强度、科研建议和论文推荐使用同一份课程与兴趣资料，服务端按以下步骤处理：

1. **理解选课。** DeepSeek 根据课程名称、类别和领域信息识别研究方向，将用户输入的兴趣转换成检索词。通识课程不会被统一归入人工智能。
2. **检索近期论文。** 分别查询兴趣相关与选课相关的 arXiv 论文，检索窗口为截至当天的近 180 天，按论文链接去重。
3. **生成建议并校验引用。** DeepSeek 根据当天课程的实际起止时间、连堂和空档给出强度分数，再结合领域分布与已检索摘要生成科研建议、前沿概述和论文排序理由。模型只能引用候选论文编号，服务端检查编号是否存在；检索失败或没有近期结果时，页面说明缺失的证据。

“编辑兴趣”支持添加、修改、删除最多 6 个研究领域，例如“智能体”或“强化学习”；留空时按选课推荐。论文默认展示 3 篇，可以展开全部结果、阅读摘要和详情。H5 可打开原文，微信端可复制 arXiv 链接。

进入日程页或修改课程、兴趣后会自动请求推荐，分析日期使用系统当天日期，与个人日程的查看日期无关。任务通过短请求轮询进度，同一资料的服务端结果缓存一小时，也可手动重新分析。课程或兴趣改变后，旧请求结果不会覆盖新资料。若当天课程缺少完整时间，会先提示补充时间，避免用虚构课时生成强度分析。前沿概述的依据是检索到的摘要，覆盖范围取决于 arXiv 结果；这是页面内推荐，尚无定时推送服务。

</details>

<a id="quick-start"></a>

## 快速开始 · Quick Start

需要 Node.js **22.18 或更高版本**和 npm。测试脚本使用 Node.js 的 TypeScript 类型擦除能力；微信开发还需要安装微信开发者工具并准备自己的小程序 AppID。

以下命令以 PowerShell 为例，从仓库根目录开始。前后端分别安装依赖，没有根目录的统一 `npm install` 步骤。

### 1. 生成本地配置

```powershell
node scripts/setup-local.mjs
```

脚本根据示例生成 `app/project.config.json` 和 `server/.env.local`，已有配置不会被覆盖。将 `project.config.json` 的 `appid` 改为自己的小程序 AppID；不要把 AppSecret 或模型密钥写入前端配置。

<details>
<summary><strong>查看服务配置项与空凭据示例</strong></summary>

编辑 `server/.env.local`：

```dotenv
DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
PORT=8787
WECHAT_APP_ID=
WECHAT_APP_SECRET=
```

| 配置项 | 用途 |
| --- | --- |
| `DEEPSEEK_API_KEY` | 使用自己的 DeepSeek API Key，启用强度分析、科研建议与论文推荐。 |
| `DEEPSEEK_BASE_URL` | DeepSeek 服务地址，默认 `https://api.deepseek.com`。 |
| `DEEPSEEK_MODEL` | 模型名称，默认 `deepseek-chat`。 |
| `PORT` | 本地服务端口，默认 `8787`。 |
| `WECHAT_APP_ID` / `WECHAT_APP_SECRET` | 微信登录所需，AppID 应与小程序一致；只使用游客功能时可留空。 |

</details>

### 2. 启动后端

```powershell
cd server
npm ci
npm start
```

服务默认监听 `http://127.0.0.1:8787`。打开 `/api/health` 可检查 `analysisConfigured` 与 `wechatConfigured`；这两个字段只表示配置是否齐全，不能代替真实接口联调。

不配置模型密钥时，课表、个人日程与统计仍可使用，AI 区域会显示服务未配置。天气使用独立接口，不依赖模型密钥。

### 3. 打开应用

另开一个终端，从仓库根目录执行：

```powershell
cd app
npm ci
npm run dev:weapp
```

在微信开发者工具中导入 `app` 目录，`project.config.json` 的 `miniprogramRoot` 指向 `dist/`。开发构建默认连接本机服务；联调 HTTP 回环地址时，需要在开发者工具中启用相应的本地网络调试选项。

**想先在浏览器查看？** 在 `app` 目录运行 `npm run dev:h5`，访问终端输出的本机开发地址。课程、个人日程和本机资料无需登录。

<details>
<summary><strong>构建目标、H5 与微信能力边界</strong></summary>

正式编译使用 `npm run build:weapp` 或 `npm run build:h5`。输出统一在 `app/dist`，H5 与微信构建会使用同一个目录，切换目标时重新构建对应平台。

H5 可用于查看布局、主题、课程和联网推荐；微信登录、微信头像选择、定位权限与相册保存需要在微信开发者工具或真机分别验证。当前说明以微信小程序和 H5 为范围，模板保留的其他平台构建命令未代表这些平台已完成适配。

</details>

<details>
<summary><strong>服务地址、真机联调与微信登录配置</strong></summary>

前端服务地址在编译时按以下顺序读取：`COURSE_API_URL`、`TARO_COURSE_API_URL`、`app/course-api-url.local`，最后才使用开发默认值。更改后需要重新启动开发编译。

例如在 `app` 目录指定自己可访问的服务：

```powershell
$env:COURSE_API_URL = "https://api.example.com"
npm run dev:weapp
```

也可以将地址单独写入被忽略的 `app/course-api-url.local`。生产构建未指定服务地址时，不会默认连接 `127.0.0.1`。

手机上的 `127.0.0.1` 指向手机自身。二维码预览需要手机可访问的 HTTPS 后端及微信 request 合法域名配置。当前 Node.js 服务仅监听回环地址，CORS 只允许 `http://localhost` 或 `http://127.0.0.1` 的来源（可带端口），因此本地 H5 联调应使用本机开发地址。公网部署需要另外配置 HTTPS 入口、鉴权、限流和允许的 H5 来源。本仓库没有附带云端部署或托管服务。

微信定位还需在小程序后台配置相应权限与隐私声明。微信登录在服务端交换真实登录凭证；会话保存在服务内存，十二小时后到期，重启服务后需重新登录。登录不会自动开启课表或资料的云同步。

</details>

<a id="personal-data"></a>

## 公开演示，个人课表留在本地

默认构建使用演示课程。自己的 ICS 和课表模块可以留在被忽略的本地目录，只在明确启用后参与编译。

<details>
<summary><strong>导入指南：WakeUp ICS、转换参数与本机构建开关</strong></summary>

公开构建默认使用演示数据。构建别名 `@timetable-data` 将演示数据与个人课表隔开；自己的课表保存在被 Git 忽略的 `app/src/data/timetable.local.ts`，只在显式设置 `COURSE_TIMETABLE=local` 时参与构建。

### 离线转换 WakeUp ICS

准备自己的 ICS 文件和本地转换配置，例如放在被 Git 忽略的 `.local/` 目录，配置文件为 `.local/semester-options.json`：

```json
{
  "semesterStart": "2027-03-01",
  "semesterName": "我的春季学期",
  "importId": "my-spring-term"
}
```

`semesterStart` 必须是教学第一周的周一；`semesterName` 和 `importId` 必填。可选 `semesterId` 默认等于 `importId`，`firstCourseId` 默认 `100001`。在仓库根目录执行：

```powershell
node app/scripts/import-wakeup-ics.mjs .local/source.ics .local/semester-options.json
```

默认输出到 `app/src/data/timetable.local.ts`，也可用第三个参数指定输出文件。转换在本机完成，不调用模型。导入器按同一课程名称合并课次，同时保留各阶段日期、时间、教师和地点；导入前需确认同名条目是否实际上属于不同班级。

当前解析范围是 WakeUp 导出的特定 ICS 子集：`Asia/Shanghai` 时区、当天结束且精确到分钟的课程、`FREQ=WEEKLY;INTERVAL=1;UNTIL=...` 重复规则，以及包含节次／教室／教师三行的 `DESCRIPTION`。`LOCATION` 需与其中的教室和教师一致；`EXDATE`、`RDATE` 和其他重复规则会被明确拒绝，不能将任意日历文件直接视为兼容输入。

### 在本机构建中启用

```powershell
cd app
$env:COURSE_TIMETABLE = "local"
npm run dev:weapp
```

切回演示数据时清除该环境变量后重新编译：

```powershell
Remove-Item Env:COURSE_TIMETABLE -ErrorAction SilentlyContinue
npm run dev:weapp
```

这项选择控制构建内置数据，已有设备上的本地课程不会因此被清空。同一个 `importId` 的课表只安装一次，重新转换相同 ID 不会自动覆盖本机已编辑的课程。检查公开演示效果时，应使用独立的开发者工具项目或测试存储环境。

课程数据可以记录明确的 `dates`、`startTime`、`endTime`，以及分时段的教师与教室。日期列表优先于每周／单双周规则；没有课的日期不显示该课，历史阶段不会在后续周反复叠加。原始时间未提供的节次会标记为待补充。

</details>

<a id="privacy"></a>

## 本地优先，也说清数据去向

课程与个人设置保存在当前设备；联网推荐会把课程和兴趣资料交给所配置的后端处理。登录关联微信身份，当前不提供云端课表同步、后台日程通知或论文定时推送。

<details>
<summary><strong>存储范围、外部服务、敏感文件与发布前检查</strong></summary>

课程、学期、日程、研究兴趣、资料、主题和背景保存在当前设备。清除小程序数据、浏览器存储或卸载会影响这些记录；目前没有云端备份与跨设备同步。

连接服务后，日程页会把当天课程名称与起止时间、全部选课名称／类别／领域／学分和研究兴趣发送给配置的后端，用于生成推荐。后端会向 DeepSeek 发送分析资料与候选摘要，并向 arXiv 发送检索词。定位天气会向本地服务提交坐标，再以保留两位小数的坐标查询 Open-Meteo；可以改用手动选城。

公开仓库仅保留可分享的源码、演示数据和空凭据示例。以下内容应留在本地：

- `.env.local` 等真实环境配置，DeepSeek API Key、微信 AppSecret 和其他凭据。
- `project.config.json`、微信开发者工具私人配置、服务地址文件。
- 原始个人课表、`timetable.local.ts`、导出的课表图片、日志及个人截图。

本地课表一旦参与构建，其内容也会进入小程序包。分享预览二维码或构建产物前，需要确认其中是否包含自己的日程。这里的“本地优先”指持久化方式，不代表联网分析全程离线。

提交前运行 `node scripts/check-public.mjs`，检查 Git 暂存区是否混入受保护文件或凭据。`node scripts/check-public.mjs --history HEAD` 会检查当前提交及全部祖先；旧提交中的敏感内容不会因为新增 `.gitignore` 而消失。扫描仅报告路径和问题类别，不打印密钥。可运行 `git config core.hooksPath .githooks` 启用仓库附带的推送前检查；已有其他 Git hooks 时，应先合并对应检查。

</details>

<a id="development"></a>

## 开发与验证 · Development

Taro 4.1.9 + React 18 + TypeScript 构建界面，Node.js 服务连接 DeepSeek、arXiv、Open-Meteo 与微信登录。测试包含业务逻辑和 Taro 微信渲染器事件验证，不用模拟测试替代真机权限验收。

<details>
<summary><strong>测试命令：类型检查、回归测试与真实 API 联调</strong></summary>

前端纯逻辑测试覆盖日期匹配、课程编辑保护、日程校验与持久化、主题状态、天气效果与手势；渲染集成测试使用已安装的 Taro 微信 React 渲染器，验证原生事件触发后的界面和状态变化。平台网络、存储等 API 在测试中替换为可控实现，这类测试不等于真机权限验收。

在 `app` 目录执行：

```powershell
npx --no-install tsc --noEmit --skipLibCheck
node --test scripts/*.test.mjs
```

在 `server` 目录执行：

```powershell
npm test
```

服务端自动化测试使用注入的模型、文献和平台响应，检查推荐资料传递、引用校验、失败状态、天气归一化与登录会话处理，不需要真实模型密钥。

需要真实网络联调时，先启动并配置本地服务，再在 `server` 目录执行：

```powershell
node smoke.mjs "智能体"
```

这条命令会调用真实 DeepSeek 和 arXiv，并消耗所配置账户的模型额度。它打印生成阶段、分析和论文结果，适合检查本机配置；微信登录、定位授权和相册保存仍应在对应微信环境中验收。

</details>

<details>
<summary><strong>接口参考：推荐任务、天气与微信会话</strong></summary>

| 方法与路径 | 用途 |
| --- | --- |
| `GET /api/health` | 服务健康与配置状态。 |
| `POST /api/recommendations` | 提交日期、今日课程、全部选课与兴趣，启动推荐任务。 |
| `GET /api/recommendations/:jobId` | 查询进度、结果或错误。 |
| `GET /api/weather` | 按 `latitude`、`longitude`、`label` 查询天气。 |
| `GET /api/weather/cities?q=...` | 搜索城市。 |
| `POST /api/auth/wechat` | 使用微信临时 `code` 交换本服务会话。 |
| `GET /api/auth/session` | 验证 `Authorization: Bearer ...` 会话。 |
| `POST /api/auth/logout` | 注销当前会话。 |

前后端接口类型和实际行为以 `app/src/utils/services.ts`、`server/index.mjs` 及对应测试为准。

</details>

<details>
<summary><strong>技术栈与目录结构</strong></summary>

| 层次 | 实现 |
| --- | --- |
| 小程序与 H5 | Taro 4.1.9、React 18、TypeScript、Sass、Webpack 5 |
| 状态与持久化 | React Context、Taro 本地存储、本地图片文件 |
| 本地服务 | Node.js 原生 HTTP、原生 `fetch`、内存任务队列与缓存 |
| 模型与文献 | DeepSeek Chat Completions、JSON 结果校验、arXiv API、`fast-xml-parser` |
| 天气与身份 | Open-Meteo、微信 `code2Session` |
| 验证 | Node.js Test Runner、纯逻辑回归测试、Taro 微信 React 渲染器集成测试 |

```text
.
├── app/
│   ├── config/                   # Taro 构建配置与服务地址
│   ├── src/
│   │   ├── pages/                # 四个主页面、课程管理与设置
│   │   ├── components/           # 课程编辑、日程、天气、弹层与手势容器
│   │   ├── store/                # 全局课程和外观状态
│   │   ├── utils/                # 排课规则、存储、联网与导入逻辑
│   │   └── data/                 # 公开演示数据与可选本地课表
│   ├── scripts/                  # 离线转换与回归测试
│   └── project.config.example.json
├── server/                       # 推荐、天气与微信登录接口
│   └── .env.example
├── scripts/setup-local.mjs       # 初始化本地配置，不覆盖已有文件
└── README.md
```

</details>

<p align="center">
  <a href="#quick-start">开始本地体验</a> &nbsp; · &nbsp; <a href="#experience">回到产品介绍</a>
</p>

<p align="center"><sub>README 信息层级与展示方式参考 <a href="https://github.com/aiming-lab/SimpleMem">SimpleMem</a>。品牌视觉与功能图为 ZyCo CourseTable 独立制作。</sub></p>
