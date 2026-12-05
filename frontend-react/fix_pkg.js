const fs = require("fs");
let s = fs.readFileSync("package.json", "utf8");
s = s.replace("@types/react-dom\": \"^18.3.14", "@types/react-dom\": \"^18.3.1");
fs.writeFileSync("package.json", s);
