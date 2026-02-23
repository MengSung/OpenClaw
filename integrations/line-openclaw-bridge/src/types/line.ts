export interface LineSource {
  type?: string;
  userId?: string;
}

export interface LineMessage {
  type?: string;
  text?: string;
}

export interface LineWebhookEvent {
  type?: string;
  replyToken?: string;
  source?: LineSource;
  message?: LineMessage;
  [key: string]: unknown;
}

export interface LineMessageEvent extends LineWebhookEvent {
  type: "message";
  replyToken: string;
  message: {
    type: "text";
    text: string;
  };
}

export interface LineWebhookBody {
  destination?: string;
  events?: LineWebhookEvent[];
}
