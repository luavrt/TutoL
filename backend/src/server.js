// Só para rodar localmente (npm run dev). No Vercel quem entra é api/index.js.
import app from "./app.js";

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API do TutoL em http://localhost:${PORT}`);
});
