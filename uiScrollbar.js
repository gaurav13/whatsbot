/** Slim dark scrollbars for the dashboard (WebKit + Firefox). */
export const SLIM_SCROLLBAR_CSS = `
    html {
      scrollbar-width: thin;
      scrollbar-color: #4b6278 transparent;
    }
    * {
      scrollbar-width: thin;
      scrollbar-color: #4b6278 transparent;
    }
    *::-webkit-scrollbar,
    ::-webkit-scrollbar {
      width: 7px;
      height: 7px;
    }
    *::-webkit-scrollbar-track,
    ::-webkit-scrollbar-track {
      background: rgba(15, 23, 32, 0.45);
      border-radius: 999px;
    }
    *::-webkit-scrollbar-thumb,
    ::-webkit-scrollbar-thumb {
      background: #4b6278;
      border-radius: 999px;
      border: 2px solid transparent;
      background-clip: padding-box;
    }
    *::-webkit-scrollbar-thumb:hover,
    ::-webkit-scrollbar-thumb:hover {
      background: #6d859c;
      border: 2px solid transparent;
      background-clip: padding-box;
    }
    *::-webkit-scrollbar-corner,
    ::-webkit-scrollbar-corner {
      background: transparent;
    }
    *::-webkit-scrollbar-button,
    ::-webkit-scrollbar-button {
      width: 0;
      height: 0;
      display: none;
    }
`;
