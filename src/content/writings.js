// 政策评论（opEds）与写作样本（writingSamples）均在此处维护。
// 新增评论：在 opEds 中加一条并填好 url；
// 新增写作样本：把 .docx 放入 public/papers/，在此填入相对路径 './papers/文件名.docx'，
// 网页会自动通过内置阅读器排版展示（支持脚注悬停与跳转）。

export const opEds = [
  {
    id: 'data-centres-factories',
    title: 'Why Southeast Asia Should Stop Courting Data Centres Like Factories',
    outlet: 'Global-is-Asian',
    outletNote: 'Lee Kuan Yew School of Public Policy, NUS',
    date: '18 November 2026',
    url: 'https://lkyspp.nus.edu.sg/gia/article/why-southeast-asia-should-stop-courting-data-centres-like-factories',
    summary:
      'Analyses how capital-allowance tax breaks, colocation structures, and federal–state fiscal splits in Malaysia, Indonesia, and Thailand subsidise imported AI hardware while underpricing local power and water.',
  },
  {
    id: 'tech-boom-property-bust',
    title: 'China’s Tech Boom Borrowing the Playbook of Its Property Bust',
    outlet: 'Asia Times',
    date: '3 November 2026',
    url: 'https://asiatimes.com/2026/11/chinas-tech-boom-borrowing-the-playbook-of-its-property-bust/',
    summary:
      'Examines how falling land-sale revenues have pushed Chinese local governments toward state-backed venture capital in strategic technology sectors and reshaped domestic equity-market incentives.',
  },
  {
    id: 'data-centers-move-west',
    title: 'China’s AI Data Centers Move West, But Their Tax Revenue Stays East',
    outlet: 'The Diplomat',
    date: 'November 2026',
    url: 'https://thediplomat.com/2026/11/chinas-ai-data-centers-move-west-but-their-tax-revenue-stays-east/',
    summary:
      'Examines how China’s headquarters-based corporate income tax rules and VAT deductibility thresholds prevent western compute hubs such as Ulanqab from capturing fiscal returns under the “East Data, West Computing” megaproject.',
  },
]

export const writingSamples = [
  {
    id: 'taxi-driver',
    title: 'A Taxi Driver in South Korea and Democratisation in Confucian East Asia',
    outlet: 'Essay',
    date: 'September 2026',
    words: 1994,
    docx: './papers/Chen_Yanyou_A_Taxi_Driver_Democratisation_East_Asia.docx',
    summary:
      'Examines why university students repeatedly stood at the front of democratic movements in Confucian East Asia, tracing what shifted in the state’s calculus between Gwangju in 1980, Seoul in 1987, and the failed martial law declaration in 2024.',
  },
]

export const findSample = (id) => writingSamples.find((it) => it.id === id)
