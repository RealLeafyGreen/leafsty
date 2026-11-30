import { useEffect, useState } from "react";
import { StreamChat, TokenOrProvider, User } from "stream-chat";

export type UseClientOptions = {
  apiKey: string;
  user: User;
  tokenOrProvider: TokenOrProvider;
};

export const useClient = ({
  apiKey,
  user,
  tokenOrProvider,
}: UseClientOptions): StreamChat | undefined => {
  const [chatClient, setChatClient] = useState<StreamChat>();

  useEffect(() => {
    if (!apiKey || !user?.id || !tokenOrProvider) {
      setChatClient(undefined);
      return;
    }

    const client = new StreamChat(apiKey);
    let didUserConnectInterrupt = false;

    const connectionPromise = client
      .connectUser(user, tokenOrProvider)
      .then(() => {
        if (!didUserConnectInterrupt) {
          setChatClient(client);
        }
      })
      .catch((err) => {
        console.error("useClient connectUser failed:", err);
      });

    return () => {
      didUserConnectInterrupt = true;
      setChatClient(undefined);
      connectionPromise
        .then(() => client.disconnectUser())
        .catch(() => {});
    };
  }, [apiKey, user?.id, tokenOrProvider]);

  return chatClient;
};
