export const handle = (fn) => async (req, ctx) => {
  try {
    return await fn(req, ctx);
  } catch (e) {
    if (e.name === "ValidationError" || e.name === "CastError" || e instanceof SyntaxError) {
      return Response.json({ error: "Invalid request data." }, { status: 400 });
    }
    if (e.code === 11000) {
      return Response.json({ error: "A record with that value already exists." }, { status: 409 });
    }
    if (e.code === "MONGO_CONFIG") {
      return Response.json({ error: e.message }, { status: 503 });
    }
    if (e.code === "MONGO_CONNECTION") {
      return Response.json({ error: e.message }, { status: 503 });
    }

    // Keep database URIs, query details, and other internals out of API responses/logs.
    console.error("API request failed", {
      method: req?.method,
      path: req?.url ? new URL(req.url).pathname : undefined,
      name: e.name,
      code: e.code,
    });
    return Response.json({ error: "An unexpected server error occurred." }, { status: 500 });
  }
};

export const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });
export const notFound = (m = "Not found") => Response.json({ error: m }, { status: 404 });
