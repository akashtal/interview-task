import { Lead, Job } from "./store";
import { summary, total } from "./products";
const env = process.env;
function need(key: string) {
  const v = env[key];
  if (!v) throw Error("Missing " + key);
  return v;
}
export async function deliver(l: Lead, j: Job) {
  const site = need("SITE_URL").replace(/\/$/, "");
  const paid = j.kind === "paid",
    reminder = j.kind === "reminder";
  const title = j.owner
    ? paid
      ? "New purchase received,"
      : "You have a new form submission,"
    : paid
      ? "Your product has been purchased successfully."
      : "Thank you! Our team will contact you very soon.";
  const details = [
    l.name,
    l.email,
    "+" + l.phone,
    l.address,
    summary(l),
    "₹" + total(l),
    l.id,
    ...(paid ? [l.payment] : []),
  ].map((v) => v.replace(/\s+/g, " "));
  const link = site + "/?cart=" + l.id + "#" + l.items[0].id;
  const text = reminder
    ? "Still interested in " + summary(l) + "? Visit " + site
    : title + (j.owner ? "\n" + details.join("\n") : "");
  if (j.channel === "mail") {
    const wa = env.WA_BUSINESS_NUMBER;
    const button =
      wa && l.consent
        ? "https://wa.me/" +
          wa +
          "?text=" +
          encodeURIComponent("details:" + l.id)
        : link;
    const mail = {
      from: need("TURBOSMTP_FROM"),
      to: j.owner ? need("OWNER_EMAIL") : l.email,
      subject: reminder ? "Your TryPure cart" : title,
      content: text + (reminder ? "\nView Product Details: " + button : ""),
      html_content: reminder
        ? "<p>" +
          text +
          '</p><a style="background:#773221;color:white;padding:12px 18px;display:inline-block" href="' +
          button +
          '">View Product Details</a>'
        : undefined,
    };
    const endpoint = env.TURBOSMTP_REGION === "eu"
      ? "https://api.eu.turbo-smtp.com/api/v2/mail/send"
      : "https://api.turbo-smtp.com/api/v2/mail/send";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        consumerKey: need("TURBOSMTP_CONSUMER_KEY"),
        consumerSecret: need("TURBOSMTP_CONSUMER_SECRET"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(mail),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("turboSMTP " + response.status);
    return;
  }
  const to = j.owner ? need("OWNER_WHATSAPP") : l.phone;
  const parameters = j.owner ? details : reminder ? [summary(l), site] : [];
  const components: object[] = parameters.length
    ? [
        {
          type: "body",
          parameters: parameters.map((text) => ({ type: "text", text })),
        },
      ]
    : [];
  if (reminder)
    components.push({
      type: "button",
      sub_type: "quick_reply",
      index: "0",
      parameters: [{ type: "payload", payload: "details:" + l.id }],
    });
  const p = l.items[j.item ?? 0];
  const message =
    j.kind === "details"
      ? {
          type: "image",
          image: {
            link: site + "/" + p.id + ".jpg",
            caption:
              p.name +
              " · " +
              p.size +
              " g\n" +
              p.description +
              "\n₹" +
              p.price +
              "\nBuy now: " +
              site +
              "/cart?id=" +
              l.id,
          },
        }
      : {
          type: "template",
          template: {
            name: "trypure_" + (j.owner ? "owner_" : "") + j.kind,
            language: { code: env.WA_LANGUAGE || "en_US" },
            components,
          },
        };
  const res = await fetch(
    "https://graph.facebook.com/" +
      need("WA_VERSION") +
      "/" +
      need("WA_PHONE_ID") +
      "/messages",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + need("WA_TOKEN"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messaging_product: "whatsapp", to, ...message }),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!res.ok) throw Error("WhatsApp " + res.status);
}
