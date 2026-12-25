# mkloz.com

The portfolio of Mykhailo Kloz: [www.mkloz.com](https://www.mkloz.com)

The home page comes in two versions. On a desktop with a mouse it is a film that the scroll plays: a real product,
Findafew, is built from its first table to the live app, and then the projects, the skills and the contacts follow. On
a phone, a small window, or with reduced motion it is a plain page with the same content. Anyone on a desktop can switch
between the two. The project pages are one page for both, with the film's pointer and transitions added to it for the
animated version.

There are also things to find. The footer counts them and says where to look.

## Built with

TypeScript, React 19, Vite 8, React Router 7 and Tailwind CSS 4. The film has no animation library: one scheduler
(`src/lib/cinematic/scheduler.ts`) runs its scenes, which are DOM, SVG, 2D canvas and WebGL 2. Vitest, Playwright and axe
check it, and GitHub Actions deploys it to Cloudflare Pages.

## Run it

```sh
git clone https://github.com/mkloz/portfolio
cd portfolio
npm install
npm run dev        # http://localhost:3000
```

| Command                        | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `npm run build`                | Production build in `dist/`, with route shells and discovery files     |
| `npm run preview`              | Serves that build                                                      |
| `npm run pages:dev`            | Serves it through the Cloudflare Pages runtime                         |
| `npm run check`                | Formatting, lint, types and unit tests                                 |
| `npm run check:release`        | The same with the build, the audit and the size budgets, as CI runs it |
| `npm run test:e2e`             | Browser tests, with accessibility checks                               |
| `npm run test:visual <folder>` | Compares screenshots of the main screens with an earlier build         |

## Where things are

```plaintext
src/
├── pages/
│   ├── cinematic/home/   The film: one folder for each scene
│   ├── home/             The simple home page
│   ├── project-detail/   The project pages, shared by both versions
│   └── not-found/
├── components/
│   ├── common/           What the simple version and the project pages share
│   ├── motion/           What the animated version adds: pointer, transitions, letter steps
│   ├── glass/            The refraction behind the pointer
│   ├── space/            The dark behind the pages, and what floats in it, in WebGL
│   ├── secrets/          The things to find, and the page on paper
│   └── canvasui/         Four canvas effects
├── data/                 Every fact on the site: projects, skills, copy
├── experience/           Which version a visitor gets
├── lib/                  Timeline, scheduler, springs, easing
└── styles/
test/                     Unit, browser and parity tests
scripts/                  Route shells, sitemap and size checks for the build
```

`docs/redesign/DECISIONS.md` says why things are the way they are.

## Deployment

`.github/workflows/ci-cd.yml` builds and checks one `dist` artifact. Pull requests from this repository can deploy it as a
preview, and a push to `main` deploys it to production. It needs the `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`
secrets; `CLOUDFLARE_PAGES_PROJECT_NAME` is optional.

The build also writes HTML for every route, a real 404 page, security headers, `robots.txt`, `sitemap.xml`, `llms.txt`,
`llms-full.txt`, `humans.txt` and `portfolio.json`. A Pages middleware redirects the older hostnames to
`www.mkloz.com`.

## License

[MIT](LICENSE)
