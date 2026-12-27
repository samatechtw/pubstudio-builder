use lib_shared_site_api::mail::{send_mails, Email, MailParams};
use lib_shared_types::dto::custom_data::{
    custom_event_dto::{
        EmailRowOptions, EventInfo, EventTrigger, MAX_EMAIL_BODY, MAX_EMAIL_SUBJECT,
    },
    CustomDataRow,
};

use crate::api_context::ApiContext;

fn render_template(template: &str, row: &CustomDataRow, limit: u64) -> String {
    // Stream substitutions once so repeated columns cannot build an oversized message.
    template
        .split_inclusive('}')
        .flat_map(|part| {
            if let Some((prefix, column)) = part.strip_suffix('}').and_then(|s| s.rsplit_once("${"))
            {
                [
                    prefix,
                    row.get(column).map(String::as_str).unwrap_or_default(),
                ]
            } else {
                [part, ""]
            }
        })
        .flat_map(str::chars)
        .take(limit as usize)
        .collect()
}

fn default_body(table: &str, old_row: Option<&CustomDataRow>, row: &CustomDataRow) -> String {
    let mut text = if let Some(old) = old_row {
        let mut text = format!("A row was updated in table \"{table}\"\n\nOld row:");
        for (key, val) in old {
            text.push_str(&format!("\n{key}: {val}\n"));
        }
        text.push_str("\nNew row:");
        text
    } else {
        format!("A row was added to table \"{table}\"\n")
    };
    for (key, val) in row {
        text.push_str(&format!("\n{key}: {val}\n"));
    }
    text
}

fn row_email(
    table: &str,
    options: &EmailRowOptions,
    old_row: Option<&CustomDataRow>,
    row: &CustomDataRow,
) -> (String, String) {
    let mut subject = render_template(
        options.subject.as_deref().unwrap_or_default(),
        row,
        MAX_EMAIL_SUBJECT,
    );
    subject.retain(|c| !matches!(c, '\r' | '\n' | '\u{85}' | '\u{2028}' | '\u{2029}'));
    if subject.trim().is_empty() {
        let action = if old_row.is_some() {
            "updated"
        } else {
            "added"
        };
        subject = format!("PubStudio row {action}: {table}");
    }

    let body = match options.body.as_deref() {
        Some(template) if !template.trim().is_empty() => {
            render_template(template, row, MAX_EMAIL_BODY)
        }
        _ => default_body(table, old_row, row)
            .chars()
            .take(MAX_EMAIL_BODY as usize)
            .collect(),
    };
    (subject, body)
}

pub async fn trigger_row_events(
    context: &ApiContext,
    table_name: &str,
    events: Vec<EventInfo>,
    old_row: Option<&CustomDataRow>,
    row: &CustomDataRow,
) -> i32 {
    let action = if old_row.is_some() {
        EventTrigger::UpdateRow
    } else {
        EventTrigger::AddRow
    };
    let mut triggered = 0;
    for EventInfo::EmailRow { trigger, options } in events {
        if trigger != action {
            continue;
        }
        let (subject, body) = row_email(table_name, &options, old_row, row);
        let params = MailParams {
            sender: Email::new("donotreply@pubstud.io"),
            recipients: options.recipients.iter().map(|r| Email::new(r)).collect(),
            api_key: context.config.mailsender_api_key.clone(),
            env: context.config.exec_env,
        };
        if let Err(e) = send_mails(params, &subject, Some(body), None).await {
            println!("Failed to send {trigger}: {e}");
        }
        triggered += 1;
    }
    triggered
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn recipient_only_events_keep_their_format_and_defaults() {
        let saved = json!({"recipients": ["a@example.com"]});
        let options: EmailRowOptions = serde_json::from_value(saved.clone()).unwrap();
        assert_eq!(serde_json::to_value(&options).unwrap(), saved);
        let row = CustomDataRow::from([("name".into(), "Ada".into())]);
        let old = CustomDataRow::from([("name".into(), "A".into())]);
        assert_eq!(
            row_email("people", &options, None, &row),
            (
                "PubStudio row added: people".into(),
                "A row was added to table \"people\"\n\nname: Ada\n".into(),
            )
        );
        assert_eq!(row_email("people", &options, Some(&old), &row), (
            "PubStudio row updated: people".into(),
            "A row was updated in table \"people\"\n\nOld row:\nname: A\n\nNew row:\nname: Ada\n".into(),
        ));
    }

    #[test]
    fn templates_use_current_values_once_and_strip_subject_line_breaks() {
        let row = CustomDataRow::from([
            ("name".into(), "A\r\nB".into()),
            ("note".into(), "<b>${name}</b>".into()),
        ]);
        let mut options: EmailRowOptions = serde_json::from_value(json!({
            "recipients": ["a@example.com"], "subject": "Hi\n${name}\u{2028}!"
        }))
        .unwrap();
        let (subject, body) = row_email("people", &options, None, &row);
        assert_eq!(subject, "HiAB!");
        assert!(body.starts_with("A row was added"));
        options.subject = Some("${missing}".into());
        options.body = Some("${note}\n${name}${name}${missing}".into());
        let (subject, body) = row_email("people", &options, Some(&CustomDataRow::new()), &row);
        assert_eq!(subject, "PubStudio row updated: people");
        assert_eq!(body, "<b>${name}</b>\nA\r\nBA\r\nB");
    }

    #[test]
    fn limits_apply_after_expansion_at_character_boundaries() {
        let row = CustomDataRow::from([("note".into(), "界".repeat(6000))]);
        let options: EmailRowOptions = serde_json::from_value(json!({
            "recipients": ["a@example.com"], "subject": "${note}", "body": "${note}${note}"
        }))
        .unwrap();
        let (subject, body) = row_email("people", &options, None, &row);
        assert_eq!(subject, "界".repeat(200));
        assert_eq!(body, "界".repeat(10000));
    }
}
