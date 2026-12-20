import path from "node:path";
import index from "./index.html";

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: Number(Bun.env.PORT ?? 5173),
  development: true,
  routes: {
    "/": index,
    "/icons/:name": async (req) => {
      const file = Bun.file(
        path.join("public/icons", path.basename(req.params.name)),
      );
      return (await file.exists())
        ? new Response(file)
        : new Response("Not found", { status: 404 });
    },
  },
});

console.log(`Listening on ${server.url}`);
