
require("dotenv").config();

const bcrypt = require("bcryptjs");
const readline = require("readline");
const pool = require("../config/db");

const email = "admin@printora.com";

function getPassword() {
    return new Promise(function (resolve) {
        const stdin = process.stdin;
        const stdout = process.stdout;

        let password = "";

        stdout.write("Enter Owner Password: ");

        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding("utf8");

        function handleInput(key) {
            if (key === "\u0003") {
                stdout.write("\nCancelled.\n");
                process.exit();
            }

            if (key === "\r" || key === "\n") {
                stdin.setRawMode(false);
                stdin.pause();
                stdin.removeListener("data", handleInput);
                stdout.write("\n");
                resolve(password);
            } else if (key === "\u007f" || key === "\b") {
                password = password.slice(0, -1);
            } else {
                password += key;
            }
        }

        stdin.on("data", handleInput);
    });
}

async function createOwner() {
    try {
        const password = await getPassword();

        if (password.length < 12) {
            console.log("Password must be at least 12 characters.");
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO owners (email, password_hash)
             VALUES ($1, $2)
             ON CONFLICT (email) DO NOTHING
             RETURNING owner_id`,
            [email, hashedPassword]
        );

        if (result.rowCount === 0) {
            console.log("Owner account already exists.");
        } else {
            console.log("Owner account created successfully!");
            console.log("Email:", email);
        }
    } catch (error) {
        console.error("Owner creation failed:", error.message);
    } finally {
        await pool.end();
    }
}

createOwner();
