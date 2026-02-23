export async function detectNgrokHttpsUrl(fetcher: typeof fetch = fetch): Promise<string> {
  let res: Awaited<ReturnType<typeof fetch>>;
  try {
    res = await fetcher("http://127.0.0.1:4040/api/tunnels");
  } catch {
    throw new Error("ngrok_api_unavailable");
  }

  if (!res.ok) {
    throw new Error("ngrok_api_unavailable");
  }

  let body: {
    tunnels?: Array<{ proto?: string; public_url?: string }>;
  };
  try {
    body = (await res.json()) as {
      tunnels?: Array<{ proto?: string; public_url?: string }>;
    };
  } catch {
    throw new Error("ngrok_api_unavailable");
  }

  const url = body.tunnels?.find((t) => t.proto === "https")?.public_url;
  if (!url) {
    throw new Error("ngrok_https_tunnel_not_found");
  }

  return url;
}
