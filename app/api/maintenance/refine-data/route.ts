import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const AuthSchema = z.object({
  'x-api-key': z
    .string()
    .refine((key) => key === process.env.MAINTENANCE_API_KEY, 'Invalid Maintenance API Key'),
});

type RefinementJobResult = {
  processed: number;
  tagsGenerated: string[];
  status: string;
};

const mockRefinementJob = async (): Promise<RefinementJobResult> => {
  console.log('[MAINTENANCE] Initiating AI Refinement Job...');
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const recordsToProcess = 96;
  const newTags = ['budget-travel', 'historic-setting', 'central-newport', 'business-ready'];

  console.log(`[MAINTENANCE] Simulating update of ${recordsToProcess} records with new tags.`);

  return {
    processed: recordsToProcess,
    tagsGenerated: newTags,
    status: 'SUCCESS_TAG_ENRICHMENT_JOB_SIMULATED',
  };
};

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key');

  const authResult = AuthSchema.safeParse({ 'x-api-key': apiKey });
  if (!authResult.success) {
    return NextResponse.json({ error: 'Unauthorized access to maintenance endpoint.' }, { status: 401 });
  }

  try {
    const jobResult = await mockRefinementJob();

    return NextResponse.json(
      {
        message: `Data enrichment job complete. Processed ${jobResult.processed} records.`,
        details: jobResult,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('[MAINTENANCE ERROR]', error);
    return NextResponse.json({ error: 'Internal server error during enrichment job.' }, { status: 500 });
  }
}
