export const runtime = 'nodejs';

export async function POST(request) {
    try {
        const raw = await request.text();

        if (raw.length > 12000) {
            return Response.json(
                { ok: false, error: 'Payload too large' },
                { status: 413 }
            );
        }

        const { rating, feedback, source, device, name = "", contact = "", email = "" } = JSON.parse(raw);

        if (
            typeof name !== "string" || name.length > 100 ||
            typeof contact !== "string" || contact.length > 40 ||
            typeof email !== "string" || email.length > 254 ||
            (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5 ||
            typeof feedback !== 'string' ||
            feedback.length > 2000 ||
            !['home', 'editor', 'export'].includes(source) ||
            !['mobile', 'tablet', 'desktop'].includes(device)
        ) {
            return Response.json(
                { ok: false, error: 'Invalid payload' },
                { status: 400 }
            );
        }

        const url = process.env.FEEDBACK_SHEETS_URL?.trim();
        const secret = process.env.FEEDBACK_SHEETS_SECRET?.trim();

        if (!url || !secret) {
            return Response.json(
                { ok: false, error: 'Missing environment variables' },
                { status: 503 }
            );
        }

        const result = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                secret,
                rating,
                feedback,
                source,
                device, name, contact, email,
            }),
            redirect: 'follow',
            signal: AbortSignal.timeout(30000),
            cache: 'no-store',
        });

        const text = await result.text();

        let data;

        try {
            data = JSON.parse(text);
        } catch {
            throw new Error(
                `Google returned non-JSON response: HTTP ${result.status}`
            );
        }

        if (!result.ok || !data.ok) {
            throw new Error(data.error || 'Google Sheet rejected submission');
        }

        return Response.json({ ok: true });

    } catch (error) {
        console.error('Feedback API Error:', error.message);

        return Response.json(
            {
                ok: false,
                error: process.env.NODE_ENV === 'development'
                    ? error.message
                    : 'Feedback submission failed',
            },
            { status: 502 }
        );
    }
}