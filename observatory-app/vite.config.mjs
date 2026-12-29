export default {
  assetsInclude: ["**/*.bin"],
  build: {
    rollupOptions: {
      input: ["index.html", "audited-discovery/index.html"],
    },
  },
};
