import { Link } from 'react-router-dom';
import { useI18n } from '../i18n.jsx';
import Icon from '../components/Icons.jsx';

// The "conditions of connection" a sender and a traveler each accept in the app before they can chat.
// Same wording as the app (carrywise_app/lib/widgets/chat_conditions_view.dart, the cond* strings, version v1):
// when it changes there, change it here too.
export default function ChatConditions() {
  const { t } = useI18n();

  return (
    <main className="legal-page">
      <div className="legal-container">
        <Link to="/" className="legal-back">
          <Icon name="back" size={18} />
          {t('privacy.back')}
        </Link>
        <span className="important-tag">
          <Icon name="alert" size={16} />
          {t('conditions.important')}
        </span>
        <h1>{t('conditions.title')}</h1>
        <p className="legal-intro">{t('conditions.intro')}</p>
        {t('conditions.sections').map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.before.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {section.items.length > 0 && (
              <ul>
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.after && <p>{section.after}</p>}
          </section>
        ))}
        <section>
          <h2>{t('conditions.acceptTitle')}</h2>
          <p>{t('conditions.acceptIntro')}</p>
          <blockquote className="legal-quote">{t('conditions.acceptText')}</blockquote>
        </section>
      </div>
    </main>
  );
}
