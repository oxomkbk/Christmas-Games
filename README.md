<div align="center">

**软趴趴小黑屋Ai资源网：[https://human.rlybtd.com/](https://human.rlybtd.com/)**

# 🎄 叮当狂奔 · Jingle Rush

### 一棵可以点亮、可以互动、可以追逐的 3D 圣诞树

**圣诞树交互音乐互动游戏** · Three.js · TypeScript · Vite · 自研 GLSL · GSAP

中文 / English 双语 · 电脑与手机浏览器都能玩

</div>

> 有人偷走了树顶的星星，整座小镇的灯一下子全灭了。五个朋友从彩球里跳出来，追着小浣熊下了树——接下来轮到你：踩上滑雪板，穿过糖果小镇、棉花糖王国、冰湖水族馆和糖果银河，把星星追回来。
>
> **这不是一张静态贺卡，而是一整个可以玩、可以听、可以拍的 3D 圣诞世界。**

---

## 📸 截图

<p align="center">
  <img src="screenshot/01-christmas-village.jpg" alt="圣诞小镇主界面：极光、月亮、钟楼与点亮的圣诞树" width="100%">
</p>
<p align="center"><sub><b>圣诞小镇 · 主界面</b> — 极光下的巨大圣诞树、钟楼与木屋小镇，左下角是出发与全部玩法入口</sub></p>

<p align="center">
  <img src="screenshot/02-opening-story.jpg" alt="开场剧情：星星大盗、圣诞老人、叮当狂奔、小雪、小浣熊，以及设置面板" width="100%">
</p>
<p align="center"><sub><b>开场剧情与设置</b> — 小浣熊偷星，五位朋友依次登场；上排是主线开场分镜，下排是角色与三档难度、音量和画质设置</sub></p>

| 胡桃夹子峡谷 | 终章派对 |
| :---: | :---: |
| <img src="screenshot/03-nutcracker-valley.jpg" alt="胡桃夹子峡谷实机：踩着滑板穿过糖果拱门与铃铛" width="100%"> | <img src="screenshot/04-finale-party.jpg" alt="终章派对：圣诞快乐灯光字、烟花、无人机与全体角色合影" width="100%"> |
| **胡桃夹子峡谷** — 转向滑过铃铛，主旋律随你响起，连击分数实时结算 | **终章派对** — 星星回家，无人机拼出「圣诞快乐」，烟花、彩带和全体朋友一起庆祝 |

---

## ✨ 这是什么

一座被雪覆盖的圣诞小镇，镇中央是一棵挂满彩灯的巨大圣诞树。你可以：

- **点亮圣诞树**：点击树顶的星星，或按下「点亮圣诞树」，看灯光一层层亮起、无人机拼出祝福语、烟花升空。
- **玩主线「叮当狂奔」**：约 2 分 20 秒的节奏跑酷剧情，从开场动画、八个世界追逐，到结局一起把星星送回家，最后拍下一张全体合影，还能保存为成绩海报。
- **音乐是玩出来的**：滑过铃铛，主旋律就会响起；漏掉铃铛，旋律会退到背景里。所有画面、判定和音乐都读同一个 136 BPM 的节拍时钟，不会音画不同步。
- **逛小镇**：自由探索、电影巡游、敲响铃铛、点击彩球收集祝福、在天空放烟花、写下心愿，雪地里还藏着猫、信、音乐盒、雪花球、雪人和驯鹿。
- **拍一段视频**：内置 9:16 竖屏自动巡游录制，带声音，一键给你拍好六个场景的圣诞大片。
- **把祝福送给他/她**：改一行配置文件就能换成收礼人的名字、祝福语和签名，链接里也能直接带名字。

整个项目**没有加载任何外部 3D 模型或贴图**：山、树、雪、糖果、礼物、角色全部由代码生成；音乐和音效由 `tools/music` 里的合成器现场渲染成 WAV/MP3；字体也存放在仓库里，打开页面不需要访问第三方资源。

---

## 🚀 快速开始

需要 **Node.js 20 或更高版本**。

```bash
npm install
npm run dev        # 开发模式 → http://localhost:5173
npm run build      # 类型检查并构建到 dist/
npm run preview    # 预览构建结果 → http://localhost:4173
```

`dist/` 是**纯静态站点**，资源全部使用相对路径，可以直接丢到任意静态托管（GitHub Pages、Vercel、Netlify、Nginx 子目录都可以）。

**GitHub Pages 部署**：直接在仓库 Settings → Pages 里选择 `main` 分支的根目录（`/`）即可，无需改任何设置。仓库根目录的 `index.html` 会自动跳转到构建好的 `dist/`；也可以直接访问 `https://你的用户名.github.io/仓库名/dist/`。源码的开发入口是 `game.html`。

> ⚠️ 必须通过 `http://` 或 `https://` 打开。直接双击 `dist/index.html` 用 `file://` 协议是玩不了的，浏览器会拦截 ES Module。
>
> 💡 **不想装环境？** 仓库里已经带了构建好的 `dist/`，进入 `dist` 目录起一个静态服务器就能直接玩，例如：

```bash
cd dist
npx serve .
# 或者
python -m http.server 4173
```

---

## 🎮 操作说明

### 小镇模式

| 操作 | 效果 |
| --- | --- |
| 点击天空 | 在那个位置放一朵烟花 |
| 按住天空 | 蓄力三级大烟花 |
| 在天空画一笔 | 画出的线条会燃烧并炸开 |
| 点击雪地 / 冰面 | 一圈光环穿过小镇 |
| 拖动画面 | 环绕圣诞树旋转视角 |
| 点击星星 / 「点亮圣诞树」 | 开始点灯仪式 |
| 点击彩球、铃铛、礼物、灯笼 | 收获彩蛋祝福、铃声和惊喜 |
| `Tab` | 打开 / 关闭控制面板 |
| `W A S D` / `Q E` / `Shift` | 自由模式：移动、下降/上升、加速 |
| `←` `→` | 电影巡游：上一镜头 / 下一镜头 |
| `M` · `F` · `H` | 声音 · 全屏 · 隐藏界面 |

### 主线「叮当狂奔」

| 操作 | 效果 |
| --- | --- |
| 鼠标移动 / `←` `→` / `A` `D` / 手指滑动 | 转向，滑过铃铛与拱门 |
| 点击 / `空格` / `↑` / 轻触 / 上划 | 跳跃；在跳台上起跳可以跳得更高 |
| 连击后点击 / `空格` | 朝小浣熊扔雪球 |
| 开场时点击 / `空格` | 朝小浣熊扔雪球（炸出 SPLAT） |
| `Enter` 或屏幕上的「跳过开场」 | 直接进入滑行 |
| `Esc` / `P` | 暂停 |
| 终章连续点击 / `空格` | 一起把星星推回家 |

**五名可选角色**：姜饼人、企鹅、圣诞老人、驯鹿、大礼盒。

**三档难度**：轻松（无路障，适合第一次玩）/ 标准（默认）/ 狂热（更快、更密）。可在「设置」里切换，也可以从暂停菜单进入设置。

**六个可拍场景**（拍一段视频）：谁偷了星星、糖果小镇、飞越雪人、棉花糖王国、糖果银河、星星回家。竖屏 9:16，自动运镜并录制声音，视频只保存在本地，不会上传。

---

## 🎵 主线「叮当狂奔」讲了什么

> 一只小浣熊偷走了树顶的星星，灯光熄灭。五个朋友从彩球里跳出，一个接一个追下树，绕树的圈越转越大——然后由你接上滑雪板。

1. **开场（节拍 -40 ~ 0）**：偷星、通缉令、五位朋友逐个亮相、「叮当狂奔」标题，追下圣诞树。镜头平稳不旋转，每一个切镜都踩在拍子上。
2. **追逐（节拍 0 ~ 216）**：依次穿过八个世界——
   **胡桃夹子峡谷 → 糖果小镇 → 冰湖水族馆 → 热气球天梯 → 棉花糖王国 → 玩具工厂 → 发光森林 → 糖果银河**，最后回到冰湖。
   - 转向穿过铃铛：这条音轨单独播放主旋律，命中越多旋律越完整；漏掉时旋律会退到背景。
   - 连击（Combo）达到一定数量会进入 Fever，点击或按空格向小浣熊扔雪球；命中会在它身上炸出 "SPLAT!"。
   - 没有路障会出现在「旋律要求你走的那条线」上，公平可解。
3. **终章（节拍 216 ~ 275）**：小浣熊撞上雪堆，大家才知道它偷星星的理由。所有人一起点击把星星推回树顶，灯重新亮起，无人机在夜空拼出「圣诞快乐」。玩家名字会第一个出现在片尾名单里；全体合影会在第 268 拍定格成可以保存的海报；最后星星收拢成光圈，落在小浣熊身上。

**曲目**：Joy to the World、Jingle Bells、Silent Night、Shchedryk（Carol of the Bells）——均为公有领域旋律，在本项目中重新编曲并合成；小镇华尔兹为原创。

---

## 🎁 个性化祝福

编辑 **`public/blessing.config.json`**（构建后也可以直接改 `dist/blessing.config.json`，不需要重新构建）。

| 字段 | 作用 |
| --- | --- |
| `recipient` | 收礼人名字，显示在祝福上方，并会被无人机拼出来；留空则不显示 |
| `sender` | 祝福下方的署名 |
| `title` / `titleEn` | 圣诞快乐 / Merry Christmas |
| `subtitle` / `subtitleEn` | 主标题下方的小字 |
| `message` / `messageEn` | 祝福正文，一行一条 |
| `ornamentBlessings` | 藏在彩球里的短祝福 |
| `letter` | 壁炉旁的手写信 |
| `startMood` | 开场氛围：`golden` `aurora` `romance` `midnight` `sunrise` `festival` |
| `language` | `zh` 或 `en` |

另外两种玩法：

- **链接带名字**：`https://你的域名/?to=小雪&from=阿明`，开场页会自动填好名字，可以直接当成一份专属邀请链接发出去。
- **控制面板**里的「专属祝福」，只保存在当前浏览器。

配置写错了也没关系，会自动回退到内置文案。

---

## 🔗 链接参数

| 参数 | 说明 |
| --- | --- |
| `?lang=en` | 以英文启动（默认中文） |
| `?q=ultra` `high` `balanced` `mobile` `low` | 强制指定画质档位 |
| `?to=名字&from=署名` | 预填收礼人与署名 |

---

## 🧊 画面与技术

**技术栈**：Three.js 0.180 · TypeScript 5.8 · Vite 6 · 自定义 GLSL 后处理管线 · GSAP 3.13。

- **光照烘焙**：大约 3000 盏路灯、窗户和烛光在启动时烘焙成一张带方向的俯视光照贴图，雪地、墙面、彩球都直接采样它，因此没有成百上千个动态灯光。实时灯光只有月亮、天空补光和火车头灯。
- **程序化内容**：地形、圣诞树、彩球、礼物、木屋、角色、糖果、玩具全部由代码拼装；PBR 贴图也是运行时生成的。
- **按节拍驱动**：所有动画、判定、镜头都从音频时钟读取整拍/半拍位置，画面与音乐不会漂移。
- **自适应画质**：加载时会预编译并预绘制所有内容，再跑一段测速，选出这台机器能稳定 60 帧的内部分辨率；游玩中只调整内部分辨率，画布保持全分辨率并锐化。远处的树和建筑自动切到低模，看不见的地方不绘制。
- **搬家式渲染**：进入棉花糖王国或玩具工厂时，小镇整体不绘制，所以最华丽的场景反而更轻。
- **中英双语**：界面、字幕、祝福全部双语，可一键切换。
- **柔和灯光**：检测到系统开启「减弱动态效果」时默认开启；也可以在设置里手动关闭闪屏与镜头震动。开场前有光敏性癫痫提示。

---

## 📁 项目结构

```text
public/
  blessing.config.json   个性化祝福配置
  cover.jpg              社交分享封面
src/
  App.ts                 主循环、模式切换与输入
  core/                  公共光照 GLSL、后处理管线、画质档位、随机噪声
  textures/              程序化 PBR 贴图
  world/                 天空、地形、光场、圣诞树、星星、小镇、地标、广场、森林、冰湖、火车与动态生活
  fx/                    雪花、烟花、无人机、粒子、冲击波、光柱、激光、光之鹿
  rush/                  主线：路径、铃铛、赛道与门、角色、八个世界、道具、小偷、结局、镜头卡
  show/                  DJ、舞者、彩带、LED 冰面
  share/                 视频录制、成绩海报、文件保存
  cinema/                镜头导演、镜头表、开场与点灯仪式
  interaction/           天际画画与触摸、自由相机、点击拾取、心愿
  atmosphere/            六种氛围预设
  audio/                 播放音乐与音效，并保持节拍同步
  ui/                    界面与双语，GameUI.ts 是开始页、HUD 与结算
  assets/                音频、曲谱 notes.json、本地字体
tools/
  music/synth.cpp        音乐与音效合成器（C++）
  check.mjs / run.mjs    自动浏览器检查
game.html                应用入口（Vite 开发与构建）
index.html               仓库根入口：GitHub Pages 下自动跳转到 dist/
dist/                    已构建好的静态站点
```

**关于音乐渲染**：`tools/music` 里是一段 C++ 合成器，主旋律是独立音轨——命中铃铛才完整出现，漏掉时后退到背景里。整个游戏没有风声、电流声或人群底噪。

---

## ✅ 自动化检查

```bash
npm run build && npm run preview          # 终端 A
URL=http://localhost:4173/ npm run check  # 终端 B
```

检查脚本会自动点一遍所有按钮、追逐流程、隐藏彩蛋、中英文切换、暂停与设置，并在出现任何控制台报错时判定失败。默认使用本机 Chrome，也可以用 `CHROME=/path/to/chrome` 指定浏览器。

---

## ❓ 常见问题

**打不开 / 黑屏？**
请确认是通过 `http://` 打开的，而不是双击 `dist/index.html`；并确认浏览器支持 WebGL2（Chrome、Edge、Safari 15+、Firefox 均可）。

**没有声音？**
浏览器禁止自动播放音频，需要先在开始页点一下「出发」或任意按钮。也可以按 `M` 开关声音。

**画面卡顿？**
在设置里把「画质」改成「均衡」或「流畅」，或者用链接参数 `?q=balanced`。手机会自动使用更轻的特效。

**「拍一段视频」录制出来是黑屏或没声音？**
录制的是浏览器当前实际绘制的画面，录制时页面需要保持在前台，电脑需要能流畅运行场景。Chrome / Edge / Safari 输出 MP4，Firefox 输出 WebM。

**改了名字或祝福没生效？**
开发模式下改 `public/blessing.config.json`；直接部署 `dist/` 时改 `dist/blessing.config.json`，改完强制刷新一下浏览器。

**社交分享没有大图？**
`public/cover.jpg` 已经准备好，但社交平台需要完整网址，请把 `game.html`（以及构建后的 `dist/index.html`）里的 `og:image` 改成 `https://你的域名/cover.jpg`。

**手机能玩吗？**
可以。触屏滑动转向，轻触或上划跳跃，其余按钮都做了适配；画质会自动降档。

---

## ⚠️ 已知限制

- 愿望和设置都保存在浏览器本地（`localStorage`），项目没有服务端。
- 调整画质会同时改变分辨率、反射、阴影、雪花和森林；树与小镇的细节在页面加载时确定。
- 手机和低画质档位使用简化版的冰面树影反射。
- 性能测速会选用这台机器能承受的分辨率；如果显卡中途丢失（休眠、显存不足），页面会提示并自动降一档画质重新加载。

---

## 📜 许可与致谢

- **字体**：得意黑 Smiley Sans、Noto Serif SC、Cormorant Garamond、Pinyon Script，均采用 SIL Open Font License 1.1，文本随仓库放在 `src/assets/fonts/`。
- **旋律**：Joy to the World（L. Mason 编曲，1839）、Jingle Bells（J. Pierpont，1857）、Silent Night（F. X. Gruber，1818）、Shchedryk / Carol of the Bells（M. Leontovych，1916）均为公有领域作品，本项目重新编曲并合成；小镇华尔兹为原创。
- **Three.js**：MIT License。
- **GSAP**：GreenSock Standard License，可免费使用。
- 其余模型、贴图、特效、音乐与代码均为本项目原创生成。

本项目代码采用 MIT License，详见 [LICENSE](LICENSE)。

---

## 🇬🇧 English

**Jingle Rush** is a playable 3D Christmas world in the browser. A giant Christmas tree stands in a snowy village: light it up, tap the sky for fireworks, write wishes, explore the town, or play the two-and-a-quarter-minute rhythm story **Jingle Rush**. A raccoon steals the star off the tree; five riders chase him down it, then you snowboard after him through eight worlds — steering through bells plays the melody in real time. It ends with everyone pushing the star home, a drone-written "Merry Christmas", and a group photo you can save as a poster.

Everything is generated in code — models, textures, music and sound effects (rendered by `tools/music/synth.cpp`); fonts are bundled locally. Built with Three.js, TypeScript, Vite, custom GLSL and GSAP.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-checks and writes dist/
```

`dist/` is a fully static, relative-path site — serve it over http(s) from any host or sub-folder. Personalise the blessing in `public/blessing.config.json` or via `?to=Name&from=Signature`; `?lang=en` starts in English.

<p align="center"><sub>Made with ❤️ for Christmas · 软趴趴小黑屋Ai资源网 · <a href="https://human.rlybtd.com/">https://human.rlybtd.com/</a></sub></p>
