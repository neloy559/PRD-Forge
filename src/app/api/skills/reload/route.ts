import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { cache } from '@/lib/cache';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { requireAuth } from '@/lib/api-auth';

interface SkillFileData {
  name: string;
  slug: string;
  description: string;
  promptModule?: string;
  allowedTools?: string[];
  configSchema?: Record<string, unknown>;
  version?: string;
  sourceRef?: string;
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    // Only admins can reload global skills
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can reload skills.' }, { status: 403 });
    }

    const skillsDir = join(process.cwd(), 'skills', 'global');
    let loadedCount = 0;
    let updatedCount = 0;
    let errors: string[] = [];

    if (!existsSync(skillsDir)) {
      return NextResponse.json({
        message: 'Global skills directory not found.',
        loadedCount: 0,
        updatedCount: 0,
        errors: [],
      });
    }

    let files: string[];
    try {
      files = readdirSync(skillsDir).filter((f) => f.endsWith('.skill.json'));
    } catch {
      return NextResponse.json({
        message: 'Failed to read skills directory.',
        loadedCount: 0,
        updatedCount: 0,
        errors: ['Could not read directory'],
      });
    }

    for (const file of files) {
      try {
        const filePath = join(skillsDir, file);
        const raw = readFileSync(filePath, 'utf-8');
        const data: SkillFileData = JSON.parse(raw);

        if (!data.name || !data.slug || !data.description) {
          errors.push(`${file}: missing required fields (name, slug, description)`);
          continue;
        }

        const promptModule = data.promptModule || '';
        const allowedTools = data.allowedTools || [];
        const version = data.version || '1.0.0';

        // Upsert
        const existing = await db.skill.findUnique({ where: { slug: data.slug } });

        if (existing) {
          await db.skill.update({
            where: { id: existing.id },
            data: {
              name: data.name,
              description: data.description,
              promptModule,
              allowedTools: JSON.stringify(allowedTools),
              configSchema: data.configSchema ? JSON.stringify(data.configSchema) : null,
              version,
              sourceRef: file,
              isActive: true,
            },
          });
          updatedCount++;
        } else {
          await db.skill.create({
            data: {
              scope: 'GLOBAL',
              name: data.name,
              slug: data.slug,
              description: data.description,
              sourceType: 'LOCAL_FOLDER',
              sourceRef: file,
              promptModule,
              allowedTools: JSON.stringify(allowedTools),
              configSchema: data.configSchema ? JSON.stringify(data.configSchema) : null,
              version,
              isActive: true,
              installedBy: userId,
            },
          });
          loadedCount++;
        }
      } catch (err) {
        errors.push(`${file}: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }

    // Invalidate all skill caches
    cache.invalidateByPrefix('skills:');

    return NextResponse.json({
      message: `Reloaded skills: ${loadedCount} new, ${updatedCount} updated.`,
      loadedCount,
      updatedCount,
      totalFiles: files.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Reload skills error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}