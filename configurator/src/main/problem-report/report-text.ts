import type { ReportBody } from './report-body'

export function previewBody(body: ReportBody): string {
  const picture = body.picture === null ? null : `JPEG, ${Math.round((body.picture.length * 3) / 4 / 1024)} KB`
  return JSON.stringify({ ...body, picture }, null, 2)
}

export function reportText(body: ReportBody): string {
  const lines = [
    'Pitrig problem report',
    `Source: ${body.source} ${body.version}`,
    `System: ${body.os}, language ${body.language}`,
    `Reason: ${body.reason}`,
    `Game: ${body.game || '-'}`,
    '',
    'What happened:',
    body.description,
    ...(body.steps ? ['', 'Steps:', body.steps] : []),
    ...(body.contact ? ['', `Contact: ${body.contact}`] : []),
    '',
    'Details:',
    JSON.stringify(body.details, null, 2)
  ]
  for (const [id, text] of Object.entries(body.configuration ?? {})) {
    lines.push('', `Configuration, ${id}:`, text)
  }
  return lines.join('\n')
}
