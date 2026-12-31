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
      'Malaysia, Indonesia, and Thailand have used factory-style capital-allowance tax breaks to attract AI data centres. Colocation structures and federal–state fiscal splits let imported hardware capture those subsidies while local grids absorb the strain on power and water.',
  },
  {
    id: 'data-centers-move-west',
    title: 'China’s AI Data Centers Move West, But Their Tax Revenue Stays East',
    outlet: 'The Diplomat',
    date: '3 November 2026',
    url: 'https://thediplomat.com/2026/11/chinas-ai-data-centers-move-west-but-their-tax-revenue-stays-east/',
    summary:
      'Western compute hubs such as Ulanqab struggle to turn server capacity into local revenue under China’s “East Data, West Computing” megaproject. Headquarters-based corporate income tax rules and VAT deductibility thresholds keep most fiscal returns in eastern cities.',
  },
  {
    id: 'tech-boom-property-bust',
    title: 'China’s Tech Boom Borrowing the Playbook of Its Property Bust',
    outlet: 'Asia Times',
    date: '3 November 2026',
    url: 'https://asiatimes.com/2026/11/chinas-tech-boom-borrowing-the-playbook-of-its-property-bust/',
    summary:
      'As land-sale revenues fell, Chinese local governments moved into state-backed venture capital in strategic technology sectors. That shift has changed incentives across domestic equity markets.',
  },
]

export const writingSamples = []

export const findSample = (id) => writingSamples.find((it) => it.id === id)
