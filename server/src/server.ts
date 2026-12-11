import app from "./app.js";
import { testDatabaseConnection } from "./db.js";
import { PORT } from "./config.js";

testDatabaseConnection();

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
