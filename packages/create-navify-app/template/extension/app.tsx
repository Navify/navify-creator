async function main() {
  while (!Navify?.showNotification) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Show message on start.
  Navify.showNotification("Hello!");
}

export default main;
