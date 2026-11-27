import Chat from "./chat";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string | string[] }>;
}) {
  const { doc } = await searchParams;

  return <Chat documentId={typeof doc === "string" ? doc : null} />;
}
