/** What the site says on paper, where it is a CV. The projects' facts are those of their own pages. */
export const cv = {
  summary:
    'Full-stack engineer working in TypeScript, React and NestJS, from the database schema to deployment. The six apps below include payments, real-time chat, maps and Google sign-in.',
  projects: [
    {
      slug: 'findafew',
      kind: 'Small groups for things to do',
      points: [
        'Wrote matching that scores every pair of people on personality and interests, then searches for the best group.',
        'Built an API of 28 NestJS modules on 127 PostgreSQL tables, with chat and online status over Socket.IO.',
        'Set up seven checks in GitHub Actions before a deploy, with integration tests on a real PostgreSQL and Redis.'
      ]
    },
    {
      slug: 'uevent',
      kind: 'Event marketplace',
      points: [
        'Connected Stripe so that ticket money goes straight to the organiser, who gets it in their own account.',
        'Built search by text, date, price and distance, with events as a grid, a list or pins on Google Maps.',
        'Wrote an API of 72 routes, documented in Swagger, and nine emails as React components.'
      ]
    },
    {
      slug: 'webster',
      kind: 'Design editor',
      points: [
        'Built a canvas editor on Konva with a pen, shapes, text and images, undo and a key for every tool.',
        'Added export to PNG, JPG and PDF, and designs that are saved to an account and open as they were left.',
        'Kept shapes, tools and history in separate stores, so each part of the page follows only what it uses.'
      ]
    },
    {
      slug: 'chronos',
      kind: 'Shared calendar',
      points: [
        'Built week, month and year views from scratch, with events that can be dragged, resized and repeated.',
        'Added shared calendars with roles, invitations by email and the public holidays of 115 countries.',
        'Saved a repeating event as one rule, with its dates worked out when the calendar shows them.'
      ]
    },
    {
      slug: 'usof',
      kind: 'Forum',
      points: [
        'Built the API on plain Express, with twelve MySQL triggers that keep every rating equal to its votes.',
        'Added feeds that load as you scroll, nested comments, and scheduled jobs for archiving and backups.'
      ]
    },
    {
      slug: 'citywheels',
      kind: 'Online shop',
      points: [
        'Built a Next.js storefront rendered on the server, with a catalogue, a cart, orders and reviews.',
        'Set up GitHub Actions to run lint, a build and tests against MySQL before anything is deployed.'
      ]
    }
  ],
  education: {
    school: 'Kharkiv Polytechnic Institute (KhPI)',
    degree: 'BSc Computer Science',
    place: 'Remote',
    dates: '10/2022 – 06/2026'
  }
} as const;
