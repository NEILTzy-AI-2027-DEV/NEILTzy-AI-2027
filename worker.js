
import app from "./src/index.js";

export default {
  async fetch(request, env, ctx) {
    try {
      return await app.fetch(request, env, ctx);
    } catch (error) {
      console.error("NEILTzy Worker Error:", error);

      return Response.json(
        {
          success: false,
          error: "Internal server error",
          platform: "NEILTzy AI 2027"
        },
        { status: 500 }
      );
    }
  }
};
