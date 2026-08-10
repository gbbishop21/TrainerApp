const user = JSON.parse(localStorage.getItem("user") || "{}");
const info = document.getElementById("trainer-info");

if (!user.id || user.role !== "trainer") {
  window.location.href = "/";
} else {
  info.textContent = `Signed in as ${user.name} (${user.email})`;
}
