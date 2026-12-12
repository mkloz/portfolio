module.exports = {
  '*.{ts,tsx,js,jsx,mjs,cjs}': [
    'prettier --write',
    'eslint --fix --quiet --cache --no-warn-ignored --report-unused-disable-directives'
  ],
  '*.{json,md,css,html,yml,yaml}': ['prettier --write --ignore-unknown']
};
