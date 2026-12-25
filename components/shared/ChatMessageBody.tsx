"use client";

import { Icon } from "@/components/staff/ui";

const ATT_RE = /\[attachment:((?:\/api\/support)?\/media\/([A-Za-z0-9_-]+))\|([^\]|]+)(?:\|(image|file))?\]/g;

export function formatAttachmentTag(url: string, name: string, isImage: boolean) {
  const safeName = name.replace(/[|\[\]\r\n]/g, "_").slice(0, 80) || (isImage ? "image" : "file");
  return `[attachment:${url}|${safeName}|${isImage ? "image" : "file"}]`;
}

export default function ChatMessageBody({ body }: { body: string }) {
  const attachments: { url: string; name: string; isImage: boolean }[] = [];
  const text = body
    .replace(ATT_RE, (_, _url: string, id: string, name: string, kind?: string) => {
      // Always serve both legacy and new support attachments through the authenticated route
      attachments.push({ url: `/api/support/media/${id}`, name, isImage: kind === "image" || /\.(png|jpe?g|webp|gif)$/i.test(name) });
      return "";
    })
    .trim();

  return (
    <>
      {text && <p className="whitespace-pre-wrap break-words">{text}</p>}
      {attachments.length > 0 && (
        <div className={text ? "mt-2 flex flex-col gap-2" : "flex flex-col gap-2"}>
          {attachments.map((a, i) =>
            a.isImage ? (
              <a key={`${a.url}-${i}`} href={a.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[10px] border border-s-line">
                <img src={a.url} alt={a.name} className="max-h-64 w-auto max-w-full object-contain" />
              </a>
            ) : (
              <a
                key={`${a.url}-${i}`}
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit max-w-full items-center gap-2 rounded-[10px] border border-s-line bg-s-bg px-3 py-2 text-[13px] text-s-ink hover:border-s-accent hover:text-s-accent"
              >
                <Icon name="upload_file" size={16} className="shrink-0" />
                <span className="truncate">{a.name}</span>
              </a>
            )
          )}
        </div>
      )}
    </>
  );
}
