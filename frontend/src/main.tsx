import "aws-amplify/auth/enable-oauth-listener";
import { Amplify } from "aws-amplify";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// Configure Amazon Cognito authentication
Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: "ap-south-1_lfVkugMrN",
      userPoolClientId: "6ji0fu1eubruia8drc5or27s6i",
      loginWith: {
        oauth: {
          domain: "ap-south-1lfvkugmrn.auth.ap-south-1.amazoncognito.com",
          scopes: ["openid", "email"],
          redirectSignIn: [
            "https://assignment-devops-serverless-assignment.pages.dev",
          ],
          redirectSignOut: [
            "https://assignment-devops-serverless-assignment.pages.dev",
          ],
          responseType: "code",
        },
      },
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
