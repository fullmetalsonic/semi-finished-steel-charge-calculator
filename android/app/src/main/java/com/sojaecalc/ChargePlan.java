package com.sojaecalc;

// Rows contain pitch, quantity, remaining changeover seconds, inspection seconds and partial pitch credit.
final class ChargePlan {
    static int required(double[][] rows, double elapsed, double available) {
        int total = 0;
        for (int i = 0; i < rows.length; i++) {
            double[] row = rows[i];
            double pitch = row[0];
            if (pitch < 1) throw new IllegalArgumentException("Invalid pitch");
            double change = Math.max(0, row[2] - elapsed);
            elapsed = Math.max(0, elapsed - row[2]);
            double work = Math.max(0, row[1] * pitch - row[4]);
            double left = Math.max(0, work - elapsed);
            elapsed = Math.max(0, elapsed - work);
            double check = Math.max(0, row[3] - elapsed);
            elapsed = Math.max(0, elapsed - row[3]);
            double quantity = Math.ceil(left / pitch - 1e-10);
            double credit = Math.max(0, quantity * pitch - left);
            int capacity = Math.max(0, (int)Math.floor((available-change-check+credit)/pitch + 1e-10));
            total += i == rows.length - 1 ? capacity : Math.min(capacity, (int)quantity);
            available -= change + left + check;
        }
        return total;
    }
}
