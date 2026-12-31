// Logic ôn tập, tách khỏi giao diện để dùng lại trên đồng hồ.
// Viết ES5, không dùng RegExp: app Lite Wearable không nhận hai thứ này đầy đủ.
var SRS = (function () {
  var GAPS = [1, 3, 7, 14, 30]; // ngày chờ sau lần nhớ thứ 1, 2, 3, 4, 5 trở đi
  var KNOWN = 3;                // nhớ đủ 3 lần giãn cách thì tính là đã thuộc
  var AGAIN = 3;                // từ chưa nhớ quay lại sau 3 thẻ

  function fresh() {
    return { v: 1, cards: {}, level: 1, streak: 0, lastDay: 0, mute: false, remind: 1, lastRemind: 0 };
  }

  // Ngày theo giờ máy, để "hôm nay" đổi lúc nửa đêm ở Việt Nam chứ không phải 7 giờ sáng.
  function dayOf(date) {
    return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  }

  function due(deck, st, day) {
    var out = [];
    for (var i = 0; i < deck.length; i++) {
      var c = st.cards[deck[i][0]];
      if (c && c[1] <= day) out.push(i);
    }
    out.sort(function (a, b) { return st.cards[deck[a][0]][1] - st.cards[deck[b][0]][1] || a - b; });
    return out;
  }

  function unseen(deck, st, max) {
    var out = [];
    for (var i = 0; i < deck.length && out.length < max; i++) {
      if (deck[i][4] === st.level && !st.cards[deck[i][0]]) out.push(i);
    }
    return out;
  }

  // Một lượt: từ đến hạn ôn trước (mọi cấp), còn chỗ thì thêm từ mới của cấp đang học.
  function start(deck, st, day, size) {
    var q = due(deck, st, day).slice(0, size);
    q = q.concat(unseen(deck, st, size - q.length));
    return { queue: q, total: q.length, done: 0, missed: {}, first: 0 };
  }

  function answer(deck, st, ses, day, ok) {
    var i = ses.queue.shift(), w = deck[i][0], c = st.cards[w] || [0, day];
    if (ok) {
      // Từ vừa quên trong lượt này chỉ lên hộp 1, không được nhảy tiếp.
      var box = ses.missed[w] ? 1 : c[0] + 1;
      if (box > GAPS.length) box = GAPS.length;
      st.cards[w] = [box, day + GAPS[box - 1]];
      ses.done++;
      if (!ses.missed[w]) ses.first++;
      if (ses.queue.length === 0) finish(st, day);
    } else {
      st.cards[w] = [0, day];
      ses.missed[w] = 1;
      ses.queue.splice(Math.min(AGAIN, ses.queue.length), 0, i);
    }
  }

  function finish(st, day) {
    if (st.lastDay === day) return;
    st.streak = st.lastDay === day - 1 ? st.streak + 1 : 1;
    st.lastDay = day;
  }

  // Bỏ một ngày thì chuỗi về 0 ngay, không đợi tới lượt học sau.
  function streak(st, day) {
    return st.lastDay >= day - 1 ? st.streak : 0;
  }

  function stats(deck, st, level) {
    var r = { total: 0, seen: 0, known: 0 };
    for (var i = 0; i < deck.length; i++) {
      if (deck[i][4] !== level) continue;
      r.total++;
      var c = st.cards[deck[i][0]];
      if (c) { r.seen++; if (c[0] >= KNOWN) r.known++; }
    }
    return r;
  }

  // Từ gợi ý của giờ này: ưu tiên từ cần ôn, hết thì lấy từ mới. Cùng giờ thì cùng từ.
  function suggest(deck, st, date) {
    var pool = due(deck, st, dayOf(date)).slice(0, 24);
    if (!pool.length) pool = unseen(deck, st, 24);
    return pool.length ? pool[date.getHours() % pool.length] : -1;
  }

  // Nhắc mỗi st.remind giờ, trong khung 8 đến 21 giờ, mỗi mốc giờ một lần.
  function shouldRemind(st, date) {
    var h = date.getHours();
    if (!st.remind || h < 8 || h > 21 || (h - 8) % st.remind) return false;
    return st.lastRemind !== dayOf(date) * 24 + h;
  }

  function reminded(st, date) {
    st.lastRemind = dayOf(date) * 24 + date.getHours();
  }

  return { fresh: fresh, dayOf: dayOf, due: due, start: start, answer: answer, streak: streak,
           stats: stats, suggest: suggest, shouldRemind: shouldRemind, reminded: reminded };
})();
if (typeof module !== 'undefined') module.exports = SRS;
