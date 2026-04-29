import fetch from "node-fetch";

const API_KEY = "YOUR_KEY_HERE";

async function test() {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1/models?key=${API_KEY}`
  );

  const data = await res.json();
  console.log(data);
}

test();