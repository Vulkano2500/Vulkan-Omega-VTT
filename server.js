const app = require('./server/app');
const port = Number(process.env.PORT || 3001);

app.listen(port, '127.0.0.1', () => {
  console.log(`Vulkan: servidor local en http://127.0.0.1:${port}`);
});
