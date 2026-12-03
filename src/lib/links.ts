export async function verifyPublicUrl(
  rawUrl: string
): Promise<{ ok: boolean; error?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "URL must start with http:// or https://." };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let res = await fetch(parsed.toString(), {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
    }).catch(() => null);

    if (!res || res.status === 405 || res.status === 403) {
      res = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
      }).catch(() => null);
    }

    clearTimeout(timeout);

    if (!res) {
      return {
        ok: false,
        error: "Could not reach this URL. Check that it is publicly accessible.",
      };
    }

    if (
      res.url.includes("accounts.google.com") ||
      res.url.includes("ServiceLogin")
    ) {
      return {
        ok: false,
        error:
          "This link redirects to a sign-in page. Set sharing to 'Anyone with the link can view'.",
      };
    }

    if (res.status >= 400) {
      return {
        ok: false,
        error: `URL returned HTTP ${res.status}. Make sure it is shared publicly.`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Timed out or failed while checking link accessibility.",
    };
  }
}
