const TelegramBot = require('node-telegram-bot-api');
const db = require('./db');
const QRCode = require('qrcode');
const puppeteer = require('puppeteer');
const fs = require('fs');
const cron = require('node-cron');

const token = '8884568281:AAFVN0Y-e4UjTuFaZqXiZqTcejbDsF6rjAY';

const bot = new TelegramBot(token, {
    polling: true
});

bot.on('message', (msg) => {

    const userId = msg.chat.id;

    db.query(
        `INSERT INTO users(id, lastMessage)
         VALUES(?, NOW())
         ON DUPLICATE KEY UPDATE
         lastMessage = NOW()`,
        [userId],
        (err) => {

            if (err) {
                console.log(err);
            }

        }
    );

});

bot.onText(/\/start/, (msg) => {

    bot.sendMessage(
        msg.chat.id,
        'Привет, Октагон!'
    );
});

bot.onText(/\/help/, (msg) => {

    bot.sendMessage(
        msg.chat.id,
        '/site - сайт Октагон\n' +
        '/creator - создатель\n' +
        '/randomItem - случайный предмет\n' +
        '/getItemByID ID - получить предмет\n' +
        '/deleteItem ID - удалить предмет'
    );

});

bot.onText(/\/site/, (msg) => {

    bot.sendMessage(
        msg.chat.id,
        'https://octagon-students.ru/'
    );

});

bot.onText(/\/creator/, (msg) => {

    bot.sendMessage(
        msg.chat.id,
        'Матюхин Тимур Васильевич'
    );

});

bot.onText(/\/randomItem/, (msg) => {

    db.query(
        'SELECT * FROM items ORDER BY RAND() LIMIT 1',
        (err, rows) => {

            if (err || rows.length === 0) {
                return bot.sendMessage(
                    msg.chat.id,
                    'Ошибка'
                );
            }

            const item = rows[0];

            bot.sendMessage(
                msg.chat.id,
                `(${item.id}) - ${item.name}: ${item.desc}`
            );

        }
    );

});

bot.onText(/\/getItemByID (.+)/, (msg, match) => {

    const id = Number(match[1]);

    db.query(
        'SELECT * FROM items WHERE id = ?',
        [id],
        (err, rows) => {

            if (err || rows.length === 0) {
                return bot.sendMessage(
                    msg.chat.id,
                    'Ошибка'
                );
            }

            const item = rows[0];

            bot.sendMessage(
                msg.chat.id,
                `(${item.id}) - ${item.name}: ${item.desc}`
            );

        }
    );

});

bot.onText(/\/deleteItem (.+)/, (msg, match) => {

    const id = Number(match[1]);

    db.query(
        'DELETE FROM items WHERE id = ?',
        [id],
        (err, result) => {

            if (err) {
                return bot.sendMessage(
                    msg.chat.id,
                    'Ошибка'
                );
            }

            if (result.affectedRows === 0) {
                return bot.sendMessage(
                    msg.chat.id,
                    'Ошибка'
                );
            }

            bot.sendMessage(
                msg.chat.id,
                'Удачно'
            );

        }
    );

});

bot.onText(/^!qr (.+)$/, async (msg, match) => {

    const text = match[1];

    try {

        const fileName = 'qr.png';

        await QRCode.toFile(
            fileName,
            text
        );

        await bot.sendPhoto(
            msg.chat.id,
            fileName
        );

    } catch (error) {

        console.log(error);

        bot.sendMessage(
            msg.chat.id,
            'Ошибка'
        );
    }

});

bot.onText(/^!webscr (.+)$/, async (msg, match) => {

    const url = match[1];

    try {

        const browser = await puppeteer.launch({
            headless: true
        });

        const page = await browser.newPage();

        await page.goto(
            url,
            {
                waitUntil: 'networkidle2'
            }
        );

        const fileName = 'screenshot.png';

        await page.screenshot({
            path: fileName,
            fullPage: true
        });

        await browser.close();

        await bot.sendPhoto(
            msg.chat.id,
            fileName
        );

    } catch (error) {

        console.log(error);

        bot.sendMessage(
            msg.chat.id,
            'Ошибка'
        );
    }

});

cron.schedule(
    '0 13 * * *',
    () => {

        console.log('Проверка пользователей');

        db.query(
            `
            SELECT *
            FROM users
            WHERE lastMessage < DATE_SUB(NOW(), INTERVAL 2 DAY)
            `,
            (err, users) => {

                if (err) {
                    console.log(err);
                    return;
                }

                console.log(users);

                for (const user of users) {

                    db.query(
                        'SELECT * FROM items ORDER BY RAND() LIMIT 1',
                        (err, rows) => {

                            if (err || rows.length === 0) {
                                return;
                            }

                            const item = rows[0];

                            bot.sendMessage(
                                user.id,
                                `(${item.id}) - ${item.name}: ${item.desc}`
                            );

                        }
                    );

                }

            }
        );

    },
    {
        timezone: 'Europe/Moscow'
    }
);