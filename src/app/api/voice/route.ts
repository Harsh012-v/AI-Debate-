import { NextResponse } from 'next/server';
import { Competitor } from '@/types';

const VOICE_IDS: Record<Competitor, string> = {
    modi: 'wzVFxVZCBIi6KBxNhQDI',
    sonia: 'Nhs7eitvQWFTQBsf0yiT',
};

const MAX_TEXT_LENGTH = 5000;

function isCompetitor(value: unknown): value is Competitor {
    return value === 'modi' || value === 'sonia';
}

export async function POST(request: Request) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
    }

    if (typeof body !== 'object' || body === null) {
        return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 });
    }

    const payload = body as { text?: unknown; competitor?: unknown };
    if (typeof payload.text !== 'string' || !payload.text.trim()) {
        return NextResponse.json({ error: 'Text is required.' }, { status: 400 });
    }
    if (payload.text.length > MAX_TEXT_LENGTH) {
        return NextResponse.json({ error: 'Text exceeds the maximum length.' }, { status: 413 });
    }
    if (!isCompetitor(payload.competitor)) {
        return NextResponse.json({ error: 'A valid competitor is required.' }, { status: 400 });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
        return NextResponse.json({ error: 'ElevenLabs is not configured.' }, { status: 503 });
    }

    let response: Response;
    try {
        const voiceId = VOICE_IDS[payload.competitor];
        response = await fetch(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'xi-api-key': apiKey,
                    Accept: 'audio/mpeg',
                },
                body: JSON.stringify({
                    text: payload.text.trim(),
                    model_id: 'eleven_multilingual_v2',
                }),
                cache: 'no-store',
            },
        );
    } catch (error) {
        console.error('Could not connect to ElevenLabs:', error);
        return NextResponse.json({ error: 'Could not connect to ElevenLabs.' }, { status: 502 });
    }

    if (!response.ok) {
        const details = await response.text();
        console.error('ElevenLabs speech generation failed:', response.status, details);
        return NextResponse.json({ error: 'ElevenLabs speech generation failed.' }, { status: 502 });
    }
    if (!response.body) {
        console.error('ElevenLabs returned an empty audio response.');
        return NextResponse.json({ error: 'ElevenLabs returned no audio.' }, { status: 502 });
    }

    return new Response(response.body, {
        headers: {
            'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
            'Cache-Control': 'no-store',
        },
    });
}
