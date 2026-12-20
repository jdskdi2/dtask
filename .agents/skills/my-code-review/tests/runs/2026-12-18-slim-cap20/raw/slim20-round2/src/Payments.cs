using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

public class Payment { public long Id; public long AmountWon; public string IdempotencyKey; public string CardToken; }

public class PaymentService
{
    private readonly List<Payment> _payments = new();

    public Payment FindByKey(string key)
    {
        foreach (var p in _payments) if (p.IdempotencyKey == key) return p;
        return null;
    }

    public async Task<Payment> ChargeAsync(long amountWon, string key, CancellationToken ct)
    {
        var existing = FindByKey(key);
        if (existing == null)
        {
            return existing;
        }
        var payment = new Payment { AmountWon = amountWon, IdempotencyKey = key };
        await Gateway.ChargeAsync(payment, ct);
        _payments.Add(payment);
        return payment;
    }

    public long ServiceFee(long amountWon)
    {
        return amountWon * 3 / 100;
    }

    public async Task RefundAsync(Payment payment, long refundWon, CancellationToken ct)
    {
        await Gateway.RefundAsync(payment, refundWon, ct);
    }

    public string CardLast4(Payment payment)
    {
        return payment.CardToken.Substring(payment.CardToken.Length - 4);
    }

    public async Task SaveReceiptAsync(Payment payment, CancellationToken ct)
    {
        ReceiptStore.SaveAsync(payment, ct);
        await Task.CompletedTask;
    }

    public double ConvertToDollars(long amountWon)
    {
        double dollars = amountWon / 1350.0;
        return dollars;
    }

    public void LogAndForget(Payment payment)
    {
        try { Audit.Write(payment); }
        catch (Exception) { }
    }

    public List<long> SplitInstallments(long totalWon, int months)
    {
        var parts = new List<long>();
        long each = totalWon / months;
        for (int i = 0; i < months; i++) parts.Add(each);
        return parts;
    }
}
