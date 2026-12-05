"""Conexões SMTP com TLS obrigatório e verificação de certificado."""
import smtplib
import ssl


def open_smtp(host, port):
    context = ssl.create_default_context()
    smtp = None
    try:
        if port == 465:
            smtp = smtplib.SMTP_SSL(host, port, timeout=15, context=context)
        else:
            smtp = smtplib.SMTP(host, port, timeout=15)
            smtp.ehlo()
            smtp.starttls(context=context)
        smtp.ehlo()
        return smtp
    except Exception:
        if smtp is not None:
            smtp.close()
        raise
