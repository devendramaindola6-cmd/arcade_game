from pathlib import Path
import re

import streamlit as st
import streamlit.components.v1 as components


ROOT = Path(__file__).parent
SOURCE_FILE = ROOT / "remixed-4e4c835f.tsx"


def build_component_html() -> str:
    source = SOURCE_FILE.read_text(encoding="utf-8")
    source = re.sub(r'^import\s+\{\s*useState,\s*useEffect,\s*useCallback,\s*useRef\s*\}\s+from\s+"react";\s*', "", source)
    source = source.replace("export default function App()", "function App()")

    storage_shim = """
const { useState, useEffect, useCallback, useRef } = React;

window.storage = {
  async get(key) {
    const value = window.localStorage.getItem(key);
    return value === null ? null : { value };
  },
  async set(key, value) {
    window.localStorage.setItem(key, value);
  }
};
"""

    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      html, body, #root {{
        margin: 0;
        min-height: 100vh;
        background: #0d1117;
      }}
      * {{
        box-sizing: border-box;
      }}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <script type="text/babel" data-presets="react">
{storage_shim}
{source}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
    </script>
  </body>
</html>"""


def main() -> None:
    st.set_page_config(page_title="Arcade Portal", page_icon="🎮", layout="wide")
    st.markdown(
        """
        <style>
          .stApp {
            background: #0d1117;
          }
          header, footer {
            visibility: hidden;
          }
          .block-container {
            padding: 0;
            max-width: none;
          }
          iframe {
            display: block;
          }
        </style>
        """,
        unsafe_allow_html=True,
    )

    components.html(build_component_html(), height=760, scrolling=True)


if __name__ == "__main__":
    main()
