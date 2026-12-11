export const googleStylesheet =
  'https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=DM+Sans:opsz,wght@9..40,200;9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:opsz,wght@6..72,300;6..72,400&display=swap';

export const woff2URLs = (css) => [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)\s'"]+\.woff2/g))];
