// 政策评论（opEds）与写作样本（writingSamples）在此处维护。
// 新增评论：在 opEds 中加一条并填入已发布链接 url；
// 新增写作样本：把去 AI 精修好的 .docx 放入 public/papers/，再在 writingSamples 中注册即可自动启用内置脚注阅读器。

export const opEds = [
  {
    id: 'data-centres-factories',
    title: 'Why Southeast Asia Should Stop Courting Data Centres Like Factories',
    outlet: 'Global-is-Asian',
    outletNote: 'LKYSPP, NUS',
    date: '18 November 2026',
    url: 'https://lkyspp.nus.edu.sg/gia/article/why-southeast-asia-should-stop-courting-data-centres-like-factories',
    summary:
      'Malaysia, Indonesia, and Thailand offer factory-style capital-allowance tax breaks to attract AI data centres. Because of colocation structures and federal–state fiscal splits, these incentives subsidise imported hardware while local grids underprice power and water.',
  },
  {
    id: 'data-centers-move-west',
    title: 'China’s AI Data Centers Move West, But Their Tax Revenue Stays East',
    outlet: 'The Diplomat',
    date: '3 November 2026',
    url: 'https://thediplomat.com/2026/11/chinas-ai-data-centers-move-west-but-their-tax-revenue-stays-east/',
    summary:
      'Headquarters-based corporate income tax rules and VAT deductibility thresholds prevent western compute hubs such as Ulanqab from capturing fiscal returns under China’s “East Data, West Computing” megaproject.',
  },
  {
    id: 'tech-boom-property-bust',
    title: 'China’s Tech Boom Borrowing the Playbook of Its Property Bust',
    outlet: 'Asia Times',
    date: '3 November 2026',
    url: 'https://asiatimes.com/2026/11/chinas-tech-boom-borrowing-the-playbook-of-its-property-bust/',
    summary:
      'Chinese local governments have responded to falling land-sale revenues by putting state-backed venture capital into strategic technology sectors and reshaping domestic equity-market incentives.',
  },
]

export const writingSamples = []

export const findSample = (id) => writingSamples.find((it) => it.id === id)
