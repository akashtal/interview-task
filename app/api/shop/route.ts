export function GET() {
  return new Response("This shop endpoint has been retired.", { status: 410 });
}
export const POST = GET;
