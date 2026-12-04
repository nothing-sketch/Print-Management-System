
const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");

fileInput.addEventListener("change", function () {

    if (fileInput.files.length > 0) {
        fileName.innerText = fileInput.files[0].name;
    } else {
        fileName.innerText = "No file selected";
    }

});

const submitButton = document.getElementById("submitButton");

submitButton.addEventListener("click", function () {
    alert("Next step: Configure your print order!");
});
