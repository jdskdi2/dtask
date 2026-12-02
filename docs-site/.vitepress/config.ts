import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'dtask 사용자 매뉴얼',
  description: 'Obsidian 호환 Markdown 파일을 사용하는 터미널 태스크 매니저: TUI 화면, 키보드 조작, CLI 명령, 데이터 형식',
  lang: 'ko',
  base: '/dtask/',

  themeConfig: {
    nav: [
      { text: '가이드', link: '/guide/getting-started' },
      { text: '레퍼런스', link: '/reference/cli' },
    ],

    sidebar: [
      {
        text: '가이드',
        items: [
          { text: '시작하기', link: '/guide/getting-started' },
          { text: 'TUI 화면', link: '/guide/tui' },
          { text: '검색', link: '/guide/search' },
          { text: '편집과 저장', link: '/guide/editing' },
          { text: 'CLI 작업 흐름', link: '/guide/cli' },
        ],
      },
      {
        text: '레퍼런스',
        items: [
          { text: 'CLI 명령', link: '/reference/cli' },
          { text: '키보드 단축키', link: '/reference/keyboard' },
          { text: 'Markdown 데이터 형식', link: '/reference/file-format' },
          { text: '상태 심볼', link: '/reference/symbols' },
        ],
      },
    ],

    search: {
      provider: 'local',
    },

    outline: 'deep',
    lastUpdated: false,
  },
})
