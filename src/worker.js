
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405 }
        );
      }

      try {
        const body = await request.json();

        if (!Array.isArray(body.messages) || body.messages.length === 0) {
          return Response.json(
            { error: "Please enter a message." },
            { status: 400 }
          );
        }

        const messages = body.messages
          .filter(
            (m) =>
              ["user", "assistant"].includes(m.role) &&
              typeof m.content === "string"
          )
          .slice(-12);

        if (messages.length === 0) {
          return Response.json(
            { error: "Invalid messages." },
            { status: 400 }
          );
        }

        // Rate limiting: 10 requests per minute per IP
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";

        const { success } = await env.NOVA_RATE_LIMITER.limit({
          key: ip
        });

        if (!success) {
          return Response.json(
            { error: "Too many requests. Please wait a minute and try again." },
            { status: 429 }
          );
        }

        const result = await env.AI.run(
          "@cf/google/gemma-4-26b-a4b-it",
          {
            messages: [
              {
                role: "system",
                content: "You are Nova AI, a helpful, accurate and friendly AI assistant. Answer clearly and naturally."
              },
              ...messages
            ]
          }
        );

        return Response.json({
          reply: result.choices?.[0]?.message?.content ?? "No response received."
        });

      } catch (error) {
        return Response.json(
          { error: "AI request failed. Please try again." },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
