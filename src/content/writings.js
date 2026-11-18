// The bookcase reads from this file. Each item you add here also appears
// as a new volume on the matching shelf in the 3D room.
//
// Item fields
//   id        short slug, used in the URL (#/read/<id>)
//   title     full title
//   outlet    publication name (op-eds) or a short label
//   date      as you want it displayed
//   status    'published' | 'forthcoming' | 'working'
//   summary   one or two sentences
//   url       external link (leave '' until the piece is online)
//   docx      path under /public for a Word file to read on the site
//   words     optional word count shown in the reader
//   cover     colours for the 3D volume: { paper, ink, accent }

export const sections = [
  {
    id: 'journal',
    numeral: 'I',
    title: 'Journal Articles',
    shelfLabel: 'Journal Articles',
    note: 'Peer-reviewed work. This shelf is kept open for the articles now in progress.',
    emptyNote: 'Working papers in progress.',
    items: [
      // {
      //   id: 'example-article',
      //   title: 'Title of the article',
      //   outlet: 'Journal name',
      //   date: '2027',
      //   status: 'working',
      //   summary: '',
      //   url: '',
      //   cover: { paper: '#e9e4da', ink: '#1f2a36', accent: '#7c2f2a' },
      // },
    ],
  },
  {
    id: 'op-eds',
    numeral: 'II',
    title: 'Op-Eds',
    shelfLabel: 'Op-Eds',
    note: 'Policy commentary written for general readers.',
    items: [
      {
        id: 'data-centres-factories',
        title: 'Why Southeast Asia Should Stop Courting Data Centres Like Factories',
        outlet: 'Global-is-Asian',
        outletNote: 'Lee Kuan Yew School of Public Policy, NUS',
        date: 'November 2026',
        status: 'forthcoming',
        summary:
          'How capital-allowance tax breaks, colocation structures and federal–state fiscal splits in Malaysia, Indonesia and Thailand subsidise imported AI hardware while underpricing local power and water.',
        url: '',
        cover: { paper: '#1f4744', ink: '#efe9dc', accent: '#c9a96a' },
      },
      {
        id: 'data-centers-move-west',
        title: 'China’s AI Data Centers Move West, But Their Tax Revenue Stays East',
        outlet: 'The Diplomat',
        date: '3 November 2026',
        status: 'published',
        summary:
          'How China’s headquarters-based corporate income tax rules and VAT deductibility thresholds keep western compute hubs such as Ulanqab from capturing fiscal returns under the “East Data, West Computing” megaproject.',
        url: '',
        cover: { paper: '#6b2a22', ink: '#f3ece0', accent: '#d9b47a' },
      },
      {
        id: 'tech-boom-property-bust',
        title: 'China’s Tech Boom Borrowing the Playbook of Its Property Bust',
        outlet: 'Asia Times',
        date: 'November 2026',
        status: 'published',
        summary:
          'How falling land-sale revenues have pushed Chinese local governments toward state-backed venture capital in strategic technology sectors, and how that reshapes domestic equity-market incentives.',
        url: '',
        cover: { paper: '#1e2b44', ink: '#efe9dc', accent: '#c9a96a' },
      },
    ],
  },
  {
    id: 'samples',
    numeral: 'III',
    title: 'Writing Samples',
    shelfLabel: 'Writing Samples',
    note: 'Longer analytical essays, to be read in full here.',
    items: [
      {
        id: 'taxi-driver',
        title: 'A Taxi Driver in South Korea and Democratisation in Confucian East Asia',
        outlet: 'Essay',
        date: 'September 2026',
        status: 'published',
        summary:
          'Why students stand at the front of democratic movements in Confucian East Asia. Read through the film A Taxi Driver: what changed between Gwangju in 1980 and Seoul in 1987, why martial law failed in 2024, and why collective action is harder today.',
        docx: '/papers/Chen_Yanyou_A_Taxi_Driver_Democratisation_East_Asia.docx',
        words: 1994,
        cover: { paper: '#efe8da', ink: '#22201d', accent: '#7a3326' },
      },
    ],
  },
]

export const allItems = sections.flatMap((s) => s.items.map((it) => ({ ...it, section: s.id })))
export const findItem = (id) => allItems.find((it) => it.id === id)
