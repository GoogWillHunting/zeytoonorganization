/** Cloudflare Pages Function: POST /api/didit-create-session — create Didit verification session */

export interface Env {
  DIDIT_API_KEY: string;
  DIDIT_WORKFLOW_ID: string;
}

type PagesContext<E = Env> = { request: Request; env: E };

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestGet = async (): Promise<Response> => {
  return new Response(
    JSON.stringify({
      detail: "This endpoint accepts POST only. Use the verification form to start Didit verification.",
    }),
    { status: 405, headers: CORS_HEADERS }
  );
};

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  const apiKey = env.DIDIT_API_KEY;
  const workflowId = env.DIDIT_WORKFLOW_ID;

  if (!apiKey || !workflowId) {
    return new Response(
      JSON.stringify({
        detail: "Missing DIDIT_API_KEY or DIDIT_WORKFLOW_ID. Set them in Cloudflare Pages → Settings → Environment variables.",
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }

  let body: { callback?: string; callback_method?: string; workflow_id?: string; userId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const callback = body.callback ?? "https://zeytoon.org/verification-complete";
  const callbackMethod = body.callback_method ?? "both";

  const diditRes = await fetch("https://verification.didit.me/v3/session/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      workflow_id: workflowId,
      callback,
      callback_method: callbackMethod,
      vendor_data: body.userId ?? "cloudflare-user",
    }),
  });

  const data = (await diditRes.json()) as Record<string, unknown>;

  if (!diditRes.ok) {
    return new Response(JSON.stringify({ detail: (data as { detail?: string }).detail ?? "Didit API error", ...data }), {
      status: diditRes.status,
      headers: CORS_HEADERS,
    });
  }

  const url = (data.verification_url as string) || (data.url as string);
  if (!url) {
    return new Response(
      JSON.stringify({ detail: "No verification URL from Didit", raw: data }),
      { status: 500, headers: CORS_HEADERS }
    );
  }

  // Return shape the frontend expects: url, verification_url, session_id
  const payload = {
    ...data,
    url,
    verification_url: url,
    verificationUrl: url,
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: CORS_HEADERS,
  });
};
