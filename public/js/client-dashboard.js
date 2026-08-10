const user = JSON.parse(localStorage.getItem("user") || "{}");
const info = document.getElementById("client-info");

if (!user.id || user.role !== "client") {
  window.location.href = "/";
} else {
  info.textContent = `Signed in as ${user.name} (${user.email})`;
}
